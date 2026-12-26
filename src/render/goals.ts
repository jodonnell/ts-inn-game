import { goodShape } from "./goods"
import { oldKeyShape } from "./oldKeys"
import {
  Color,
  DataTexture,
  GreaterDepth,
  Group,
  LessEqualDepth,
  LinearFilter,
  PlaneGeometry,
  RGFormat,
  ShaderMaterial,
  type BufferGeometry,
  type Vector3Like,
} from "three"
import type { Config } from "@/src/sim/config"
import { GOODS, type GoodKind } from "@/src/sim/goods"
import { KEEPSAKES, STORY_THINGS, type Kept } from "@/src/sim/keepsakes"
import { carriedBy, type Carried, type Lying } from "@/src/sim/litter"
import type { LuggageKind } from "@/src/sim/luggage"
import type { GameState } from "@/src/sim/state"
import { toDoFor } from "@/src/sim/toDo"
import { whereItGoes, type Goal } from "@/src/sim/whereTo"
import {
  middleOf,
  roomAt,
  type Furniture,
  type Litter,
  type Rect,
  type World,
} from "@/src/sim/world"
import { areaOf, areaRound } from "./areas"
import { towelsOnRail } from "./bathroom"
import { makeBed } from "./beds"
import { createCamera } from "@/src/shared/render/camera"
import { cupInHand } from "./coffee"
import type { Frame } from "./frame"
import { lyingNumber } from "./doorSigns"
import { fuseBox } from "./powerCut"
import { FURNITURE } from "./furniture"
import { trayShape, VESSEL_SHAPES } from "./kitchen"
import type { Vessel } from "@/src/sim/cooking"
import { bucketShape } from "./buckets"
import { bagShape, bigBagShape } from "./bins"
import {
  cleanLinen,
  foldedTowel,
  usedLinen,
  usedTowels,
  wetLinen,
  wetTowels,
} from "./linen"
import { keepsakeShape } from "./keepsakes"
import { LITTER_KINDS, litterShape } from "./litter"
import { OUTLINE_REACH, outlineOf } from "./outline"
import { readyMesh } from "@/src/shared/render/readyMesh"
import { ball, join, post, type Area } from "@/src/shared/render/shapes"
import { placeBetween } from "./smoothing"
import { toSpace } from "@/src/shared/render/space"
import { stepsSolid, toStanding } from "./stairs"
import { WALL_THICKNESS } from "./view"
import { doorSolid } from "./doors"
import type { Here, Stage } from "./stage"
import { doorPlaces, type DoorPlace } from "./walls"

/*
 * What a player has in hand goes into or onto something: that has a warm line
 * round it, with a soft glow, for as long as they hold it. So has the fuse box, while
 * the power is out and they have nothing in hand. The door or the stairs towards it have
 * a fainter one while it isn't in their room.
 *
 * In a room that is to be made up, all that is left to do has such a line as well, and
 * so has the door to what isn't in view. It is fainter while something is in hand, for
 * where that goes to stand out.
 */

/**
 * About those of the diamond over what E would act on: a light line, to stand out
 * from wood, in a darker glow, to stand out from white tiles.
 */
const COLORS = {
  line: new Color(0xffc63c).multiplyScalar(1.6),
  glow: new Color(0xff9410),
}
/** How strong the lines are, and what is left of them behind something. */
const SHARE = { goal: 1, door: 0.6, hidden: 0.6 }
/** What is left of the lines round what is to be done with something in hand. */
const BESIDE_GOAL = 0.4
/** It gets weaker by so much and back, once in so many seconds. */
const PULSE = { by: 0.3, seconds: 2.8 }

const createLine = (share: number, isHidden: boolean) =>
  new ShaderMaterial({
    uniforms: {
      uLine: { value: COLORS.line },
      uGlow: { value: COLORS.glow },
      uShare: { value: isHidden ? share * SHARE.hidden : share },
      uPulse: { value: 1 },
      tOutline: { value: null as DataTexture | null },
      /** From its nearest spot to its farthest from the camera, in tiles */
      uDeep: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthFunc: isHidden ? GreaterDepth : LessEqualDepth,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDepthPerTile;
      void main() {
        vUv = vec2(uv.x, 1.0 - uv.y);
        vDepthPerTile = -0.5 * projectionMatrix[2][2];
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tOutline;
      uniform vec3 uLine;
      uniform vec3 uGlow;
      uniform float uShare;
      uniform float uPulse;
      uniform float uDeep;
      varying vec2 vUv;
      varying float vDepthPerTile;
      void main() {
        vec2 dot = texture2D(tOutline, vUv).rg;
        float away = dot.r * ${OUTLINE_REACH.toFixed(3)};
        float line = smoothstep(0.0, 0.02, away) * (1.0 - smoothstep(0.05, 0.08, away));
        float glow = smoothstep(0.0, 0.02, away) * pow(1.0 - dot.r, 2.0) * 0.8;
        float alpha = max(line, glow) * uShare * uPulse;
        if (alpha < 0.004) discard;
        gl_FragDepth = gl_FragCoord.z + (1.0 - dot.g) * uDeep * vDepthPerTile;
        gl_FragColor = vec4(mix(uGlow, uLine, line), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })

/** The line round a shape, as a picture on a sheet that faces the camera. */
type Picture = Readonly<{
  sheet: BufferGeometry
  texture: DataTexture
  /** From its nearest spot to its farthest from the camera, in tiles. */
  deep: number
}>
type Lines = Readonly<{
  sheet: BufferGeometry
  materials: readonly ShaderMaterial[]
}>

/** The line round a shape, from where that is. Uses the shape up. */
const pictureOf = (shape: BufferGeometry): Picture => {
  const { left, top, width, height, columns, rows, away, depth } =
    outlineOf(shape)
  shape.dispose()
  const depths = depth.filter((each) => each > -Infinity)
  const near = depths.reduce((one, other) => Math.max(one, other))
  const far = depths.reduce((one, other) => Math.min(one, other))
  const dots = new Uint8Array(columns * rows * 2)
  away.forEach((each, i) => {
    dots[2 * i] = Math.round((255 * each) / OUTLINE_REACH)
    dots[2 * i + 1] = Math.round((255 * (depth[i] - far)) / (near - far))
  })
  const texture = new DataTexture(dots, columns, rows, RGFormat)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return {
    sheet: new PlaneGeometry(width, height)
      .translate(left + width / 2, -(top + height / 2), near)
      .applyQuaternion(createCamera().quaternion),
    ...{ texture, deep: near - far },
  }
}

/** What draws such a picture this strongly. */
const linesOf = ({ sheet, texture, deep }: Picture, share: number): Lines => ({
  sheet,
  materials: [false, true].map((isHidden) => {
    const material = createLine(share, isHidden)
    material.uniforms.tOutline.value = texture
    material.uniforms.uDeep.value = deep
    return material
  }),
})

/**
 * What a door with its frame takes up: on a wall, or through a low one, which it is
 * taller than.
 */
const areaOfDoor = ({ facing, wall, from, to }: DoorPlace): Area => {
  const long = to - from
  const deep = facing === "north" || facing === "west" ? WALL_THICKNESS : 0.03
  return facing === "south" || facing === "north"
    ? { x: from, z: wall, width: long, depth: deep }
    : { x: wall, z: from, width: deep, depth: long }
}

/** About as much as somebody takes up, sitting or standing. */
const somebody = () =>
  join([
    post({ x: 0, z: 0 }, 0.3, 0.3, 0.1, 1.1, 0),
    ball({ x: 0, z: 0 }, 1.25, 0.3, 0),
  ])

/** Each kind of thing that has a line round it, as it is drawn on this area. */
const SHAPES: Readonly<
  Record<
    Exclude<Goal["kind"], "guest"> | "door",
    (area: Area) => BufferGeometry
  >
> = {
  bed: (area) => makeBed(area),
  bin: (area) => join(FURNITURE.bin(area)),
  can: (area) => join(FURNITURE.can(area)),
  dumpster: (area) => join(FURNITURE.dumpster(area)),
  // With its towels, as only its bars would be many lines
  rail: (area) => join([...FURNITURE.rail(area), towelsOnRail(area)]),
  linens: (area) => join(FURNITURE.linens(area)),
  towels: (area) => join(FURNITURE.towels(area)),
  washer: (area) => join(FURNITURE.washer(area)),
  dryer: (area) => join(FURNITURE.dryer(area)),
  trays: (area) => join(FURNITURE.trays(area)),
  toaster: (area) => join(FURNITURE.toaster(area)),
  cooker: (area) => join(FURNITURE.cooker(area)),
  sink: (area) => join(FURNITURE.sink(area)),
  rack: (area) => join(FURNITURE.rack(area)),
  trash: (area) => join(FURNITURE.trash(area)),
  juicer: (area) => join(FURNITURE.juicer(area)),
  griddle: (area) => join(FURNITURE.griddle(area)),
  pot: (area) => join(FURNITURE.pot(area)),
  pass: (area) => join(FURNITURE.pass(area)),
  ham: (area) => join(FURNITURE.ham(area)),
  cheese: (area) => join(FURNITURE.cheese(area)),
  tomato: (area) => join(FURNITURE.tomato(area)),
  wardrobe: (area) => join(FURNITURE.wardrobe(area)),
  desk: (area) => join(FURNITURE.desk(area)),
  "writing-desk": (area) => join(FURNITURE["writing-desk"](area)),
  // From the foot of the wall it hangs on
  fuses: ({ x, z, width, depth }) =>
    fuseBox({ x: x + width / 2, z: z + depth }),
  door: doorSolid,
}

const panOf = (which: Vessel) => VESSEL_SHAPES[which].empty

/** Everything that is to be tidied up from a floor, with its middle at the origin. */
const lyingShapes = (
  config: Config,
): Readonly<Record<Exclude<Carried, LuggageKind>, () => BufferGeometry>> => {
  const spot = { x: 0, z: 0, width: 0, depth: 0 }
  const ofGuests = Object.fromEntries(
    LITTER_KINDS.map((kind) => [kind, () => litterShape(kind, spot)]),
  ) as Record<Litter["kind"], () => BufferGeometry>
  const ofInn = Object.fromEntries(
    GOODS.map(({ kind }) => [kind, () => goodShape(kind)]),
  ) as Record<GoodKind, () => BufferGeometry>
  const ofPriscilla = Object.fromEntries(
    [...KEEPSAKES, ...STORY_THINGS].map((kind) => [
      kind,
      () => keepsakeShape(kind),
    ]),
  ) as Record<Kept, () => BufferGeometry>
  return {
    ...{ ...ofGuests, ...ofInn },
    bag: () => bagShape(areaRound(config.bagSize, config)),
    bigBag: () => bigBagShape(areaRound(config.bigBagSize, config)),
    cup: () => cupInHand(),
    bucket: () => bucketShape(0, areaRound(config.leaks.bucketSize, config)),
    emptyCup: () => cupInHand(true),
    ...{ breakfastTray: trayShape, emptyTray: trayShape },
    ...{ usedTray: trayShape },
    ...{ pan: panOf("pan"), panOfEggs: panOf("pan") },
    ...{ skillet: panOf("skillet"), burntSkillet: panOf("skillet") },
    ...{ pot: panOf("pot"), burntPot: panOf("pot") },
    number: () => lyingNumber({ color: 0, label: "" }),
    ...ofPriscilla,
    box: () => keepsakeShape("box"),
    ...{ usedLinen, wetLinen, cleanLinen },
    ...{ usedTowels, wetTowels, towel: foldedTowel },
    moonKey: () => oldKeyShape("moonKey"),
    starKey: () => oldKeyShape("starKey"),
    heartKey: () => oldKeyShape("heartKey"),
    cloverKey: () => oldKeyShape("cloverKey"),
  }
}

/** Every thing in a room that takes something, but for guests. */
const goalsIn = ({ rooms }: World, room: string) => {
  const { bin, can, dumpster, rail, furniture, fixtures } = rooms[room]
  const pieceOf = (kind: Furniture["kind"]) =>
    furniture.find((piece) => piece.kind === kind)
  const beds = fixtures.filter(({ type }) => type === "bed")
  const ofRoom = {
    ...{ bin, can, dumpster, rail },
    ...{ linens: pieceOf("linens"), towels: pieceOf("towels") },
    ...{ washer: pieceOf("washer"), dryer: pieceOf("dryer") },
    ...{ toaster: pieceOf("toaster"), cooker: pieceOf("cooker") },
    ...{ trays: pieceOf("trays"), sink: pieceOf("sink") },
    ...{ rack: pieceOf("rack"), trash: pieceOf("trash") },
    ...{ juicer: pieceOf("juicer"), griddle: pieceOf("griddle") },
    ...{ pass: pieceOf("pass"), pot: pieceOf("pot") },
    ...{ ham: pieceOf("ham"), cheese: pieceOf("cheese") },
    tomato: pieceOf("tomato"),
    // For what its guest forgot, in a guest room
    wardrobe: pieceOf("wardrobe"),
    // For eggs, in the lobby
    desk: pieceOf("desk"),
    "writing-desk": pieceOf("writing-desk"),
  }
  return [
    ...beds.map((bed) => ({ kind: "bed" as const, id: bed.id, area: bed })),
    ...(Object.keys(ofRoom) as (keyof typeof ofRoom)[]).flatMap((kind) => {
      const area: Rect | undefined = ofRoom[kind]
      return area ? [{ kind, id: room, area }] : []
    }),
  ]
}

/** The fuse box, in the room whose wall it hangs on. */
const fusesIn = (world: World, area: Rect) => {
  const foot = { x: area.x + area.width / 2, y: area.y + area.height }
  return { kind: "fuses" as const, id: roomAt(world, foot), area }
}

export type GoalMarks = Readonly<{
  /** Those that are in no room of their own */
  group: Group
  /** Makes those of a room: see `MarksOfRoom`. */
  ofRoom: (stage: Pick<Stage, "world" | "inn">, map: string) => MarksOfRoom
  show: (
    frame: Frame,
    playerId: string,
    seconds: number,
    isCalm: boolean,
  ) => void
  /** Frees all but the shapes, which go with the scene they are in. */
  dispose: () => void
}>

/** The marks for one of the two reasons that something has a line round it. */
type Marks = Readonly<{
  /** What draws them all. */
  materials: readonly ShaderMaterial[]
  /** Makes one more, on whatever has this picture. */
  add: (
    picture: Picture,
    name: string,
    share?: number,
    /** Where it goes, if not with those of no room */
    into?: Group,
  ) => Group
}>

/** Those of a room for one of the reasons, by what they are on: see `markOn` and `markOnDoor`. */
type ByThing = ReadonlyMap<string, Group>
/** All that are on things in a room, or on its doors. */
export type MarksOfRoom = Readonly<{ goal: ByThing; toDo: ByThing }>

const markOn = (kind: string, id: string) => `${kind} ${id}`
/** A door has one from each of its rooms. */
const markOnDoor = (room: string, id: string) => `${room} ${id}`

/** Marks of one shape, as many as there are things to put them on. */
const createPool = (make: () => Group) => {
  const marks = [make()]
  return (places: readonly Vector3Like[]) => {
    places.forEach((place, i) => {
      marks[i] ??= make()
      marks[i].position.copy(place)
    })
    marks.forEach((mark, i) => {
      mark.visible = i < places.length
    })
  }
}

/** The marks on where what a player has in hand goes, and on what is left to do. */
export const createGoalMarks = (
  here: Here,
  config: Config,
  /** Those of each room that there is now */
  ofRooms: () => readonly MarksOfRoom[],
): GoalMarks => {
  const group = new Group()
  const pictures: Picture[] = []
  const pictured = (shape: BufferGeometry) => {
    const picture = pictureOf(shape)
    pictures.push(picture)
    return picture
  }

  /** By their kind and size, as things of a kind are mostly of one size. */
  const known = new Map<string, Picture>()
  const placed = (kind: keyof typeof SHAPES, { x, z, width, depth }: Area) => {
    const size = [kind, width.toFixed(3), depth.toFixed(3)].join()
    const picture =
      known.get(size) ?? pictured(SHAPES[kind]({ x: 0, z: 0, width, depth }))
    known.set(size, picture)
    return { picture, x, z }
  }
  const containersIn = (world: World, map: string) => {
    const fuses = world.fuseBox && fusesIn(world, world.fuseBox)
    return [...goalsIn(world, map), ...(fuses?.id === map ? [fuses] : [])].map(
      ({ kind, id, area }) => ({
        ...{ kind, id },
        ...placed(kind, areaOf(area, config)),
      }),
    )
  }
  // From each of its two rooms, as its wall is another there
  const doorsIn = ({ rooms }: World, map: string) => [
    ...doorPlaces(rooms[map], config).map((door) => ({
      ...{ id: door.id!, ...placed("door", areaOfDoor(door)) },
    })),
    ...(rooms[map].stairs ?? []).map((stairs) => {
      const { x, z } = toSpace(middleOf(stairs.steps), 0, config)
      return {
        id: stairs.id,
        picture: pictured(stepsSolid(stairs, config)),
        x,
        z,
      }
    }),
  ]

  const createMarks = (prefix: string): Marks => {
    const materials: ShaderMaterial[] = []
    const drawn = new Map<Picture, Lines>()
    const add: Marks["add"] = (
      picture,
      name,
      share = SHARE.goal,
      into = group,
    ) => {
      const lines = drawn.get(picture) ?? linesOf(picture, share)
      if (!drawn.has(picture)) materials.push(...lines.materials)
      drawn.set(picture, lines)
      const mark = new Group()
      for (const material of lines.materials) {
        const mesh = readyMesh(lines.sheet, material, `${prefix}${name}`)
        // It is only light: what is behind it is what one sees.
        mesh.raycast = () => {}
        mesh.renderOrder = 2
        mark.add(mesh)
      }
      mark.visible = false
      into.add(mark)
      return mark
    }
    return { materials, add }
  }
  const goalMarks = createMarks("goes in ")
  const toDoMarks = createMarks("to do: ")
  const ofRoom: GoalMarks["ofRoom"] = ({ world, inn: into }, map) => {
    const containers = containersIn(world, map)
    const doors = doorsIn(world, map)
    const marksOf = (
      { add }: Marks,
      isMarked: (kind: Goal["kind"]) => boolean,
    ): ByThing => {
      const byThing = new Map<string, Group>()
      for (const { kind, id, picture, x, z } of containers) {
        if (!isMarked(kind)) continue
        const mark = add(picture, `${kind} ${id}`, SHARE.goal, into)
        mark.position.set(x, 0, z)
        byThing.set(markOn(kind, id), mark)
      }
      for (const { id, picture, x, z } of doors) {
        const mark = add(picture, `door ${id}`, SHARE.door, into)
        mark.position.set(x, 0, z)
        byThing.set(markOnDoor(map, id), mark)
      }
      return byThing
    }
    return {
      goal: marksOf(goalMarks, () => true),
      toDo: marksOf(toDoMarks, (kind) => ["bed", "rail", "bin"].includes(kind)),
    }
  }
  const roundGuest = pictured(somebody())
  const showGuests = createPool(() => goalMarks.add(roundGuest, "guest"))
  const lying = Object.entries(lyingShapes(config)).map(([kind, shapeOf]) => {
    const picture = pictured(shapeOf())
    return { kind, show: createPool(() => toDoMarks.add(picture, kind)) }
  })

  /** Shows only these of some marks. */
  const showOnly = (which: keyof MarksOfRoom, names: ReadonlySet<string>) => {
    for (const { [which]: byThing } of ofRooms())
      for (const [name, mark] of byThing) mark.visible = names.has(name)
  }
  const pulseWith = ({ materials }: Marks, pulse: number) => {
    for (const { uniforms } of materials) uniforms.uPulse.value = pulse
  }

  return {
    ...{ group, ofRoom },
    show({ previous, current, alpha }, playerId, seconds, isCalm) {
      const player = current.players.find(({ id }) => id === playerId)
      const own = player && roomAt(here.world, player.place)
      const { goals, door } = player
        ? whereItGoes(here.world, current, player, config)
        : { goals: [], door: null }
      const toDo = player
        ? toDoFor(here.world, current, player, config)
        : { things: [], doors: [] }
      const onDoors = (ids: readonly string[]) =>
        own === undefined ? [] : ids.map((id) => markOnDoor(own, id))

      const goalNames = new Set([
        ...goals.map(({ kind, id }) => markOn(kind, id)),
        ...onDoors(door === null ? [] : [door]),
      ])
      showOnly("goal", goalNames)
      // What is both has the line of where to go.
      const toDoNames = [
        ...toDo.things.map(({ kind, id }) => markOn(kind, id)),
        ...onDoors(toDo.doors),
      ].filter((name) => !goalNames.has(name))
      showOnly("toDo", new Set(toDoNames))

      const placeIn = (state: GameState, wanted: string) =>
        state.guests.find(({ id }) => id === wanted)?.place
      showGuests(
        goals
          .filter(({ kind }) => kind === "guest")
          .map(({ id }) => {
            const [from, to] = [placeIn(previous, id), placeIn(current, id)!]
            return toStanding(
              here.world,
              placeBetween(from, to, alpha),
              0,
              config,
            )
          }),
      )
      const onFloor = toDo.things.flatMap((each): Lying[] =>
        each.kind === "lying" ? [each.thing] : [],
      )
      for (const each of lying)
        each.show(
          onFloor
            .filter(({ kind }) => kind === each.kind)
            .map((thing) => toStanding(here.world, middleOf(thing), 0, config)),
        )

      const turn = (2 * Math.PI * seconds) / PULSE.seconds
      const pulse = isCalm ? 1 : 1 - PULSE.by * (0.5 - 0.5 * Math.cos(turn))
      const isHolding =
        player !== undefined && carriedBy(current, player.id) !== undefined
      pulseWith(goalMarks, pulse)
      pulseWith(toDoMarks, isHolding ? BESIDE_GOAL * pulse : pulse)
    },
    dispose() {
      for (const { texture } of pictures) texture.dispose()
      for (const { materials } of [goalMarks, toDoMarks])
        for (const material of materials) material.dispose()
    },
  }
}
