import {
  Color,
  DataTexture,
  GreaterDepth,
  Group,
  LessEqualDepth,
  LinearFilter,
  Mesh,
  PlaneGeometry,
  RGFormat,
  ShaderMaterial,
  type BufferGeometry,
} from "three"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { whereItGoes, type Goal } from "@/src/sim/whereTo"
import { roomAt, type Furniture, type Rect, type World } from "@/src/sim/world"
import { areaOf } from "./areas"
import { towelsOnRail } from "./bathroom"
import { makeBed } from "./beds"
import { createCamera } from "./camera"
import type { Frame } from "./frame"
import { fuseBox } from "./powerCut"
import { FURNITURE } from "./furniture"
import { OUTLINE_REACH, outlineOf } from "./outline"
import { ball, join, post, type Area } from "./shapes"
import { placeBetween } from "./smoothing"
import { toSpace } from "./space"
import { WALL_THICKNESS } from "./view"
import { doorSolid } from "./doors"
import { doorPlaces, type DoorPlace } from "./walls"

/*
 * What a player has in hand goes into or onto something: that has a warm line
 * round it, with a soft glow, for as long as they hold it. So has the fuse box, while
 * the power is out and they have nothing in hand. The door towards it has
 * a fainter one while it isn't in their room.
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

type Lines = Readonly<{
  sheet: BufferGeometry
  materials: readonly ShaderMaterial[]
}>

/** What draws the line round a shape, from where that is. Uses the shape up. */
const linesRound = (shape: BufferGeometry, share: number): Lines => {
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
  const materials = [false, true].map((isHidden) => {
    const material = createLine(share, isHidden)
    material.uniforms.tOutline.value = texture
    material.uniforms.uDeep.value = near - far
    return material
  })
  return {
    sheet: new PlaneGeometry(width, height)
      .translate(left + width / 2, -(top + height / 2), near)
      .applyQuaternion(createCamera().quaternion),
    materials,
  }
}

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
  wardrobe: (area) => join(FURNITURE.wardrobe(area)),
  "writing-desk": (area) => join(FURNITURE["writing-desk"](area)),
  // From the foot of the wall it hangs on
  fuses: ({ x, z, width, depth }) =>
    fuseBox({ x: x + width / 2, z: z + depth }),
  door: doorSolid,
}

/** Every thing of the inn that takes something, but for guests. */
const goalsIn = (world: World) =>
  Object.entries(world.rooms).flatMap(([room, each]) => {
    const { bin, can, dumpster, rail, furniture, fixtures } = each
    const pieceOf = (kind: Furniture["kind"]) =>
      furniture.find((piece) => piece.kind === kind)
    const beds = fixtures.filter(({ type }) => type === "bed")
    const ofRoom = {
      ...{ bin, can, dumpster, rail },
      ...{ linens: pieceOf("linens"), towels: pieceOf("towels") },
      ...{ washer: pieceOf("washer"), dryer: pieceOf("dryer") },
      // For what its guest forgot, in a guest room
      wardrobe: pieceOf("wardrobe"),
      "writing-desk": pieceOf("writing-desk"),
    }
    return [
      ...beds.map((bed) => ({ kind: "bed" as const, id: bed.id, area: bed })),
      ...(Object.keys(ofRoom) as (keyof typeof ofRoom)[]).flatMap((kind) => {
        const area: Rect | undefined = ofRoom[kind]
        return area ? [{ kind, id: room, area }] : []
      }),
    ]
  })

export type GoalMarks = Readonly<{
  group: Group
  show: (
    frame: Frame,
    playerId: string,
    seconds: number,
    isCalm: boolean,
  ) => void
  /** Frees all but the shapes, which go with the scene they are in. */
  dispose: () => void
}>

/** The marks on where what a player has in hand goes, all made at once. */
export const createGoalMarks = (world: World, config: Config): GoalMarks => {
  const group = new Group()
  const all: Lines[] = []
  const made = (shape: BufferGeometry, share: number) => {
    const lines = linesRound(shape, share)
    all.push(lines)
    return lines
  }
  const add = ({ sheet, materials }: Lines, name: string) => {
    const mark = new Group()
    for (const material of materials) {
      const mesh = new Mesh(sheet, material)
      mesh.name = `goes in ${name}`
      // So that the graphics card can take it in before it is in view.
      mesh.frustumCulled = false
      // It is only light: what is behind it is what one sees.
      mesh.raycast = () => {}
      mesh.renderOrder = 2
      mark.add(mesh)
    }
    mark.visible = false
    group.add(mark)
    return mark
  }

  /** By their kind and size, as things of a kind are mostly of one size. */
  const known = new Map<string, Lines>()
  const addRound = (
    kind: keyof typeof SHAPES,
    id: string,
    { x, z, width, depth }: Area,
  ) => {
    const size = [kind, width.toFixed(3), depth.toFixed(3)].join()
    const share = kind === "door" ? SHARE.door : SHARE.goal
    const lines =
      known.get(size) ?? made(SHAPES[kind]({ x: 0, z: 0, width, depth }), share)
    known.set(size, lines)
    const mark = add(lines, `${kind} ${id}`)
    mark.position.set(x, 0, z)
    return mark
  }
  const marks = new Map<string, Group>()
  for (const { kind, id, area } of goalsIn(world))
    marks.set(`${kind} ${id}`, addRound(kind, id, areaOf(area, config)))
  if (world.fuseBox) {
    const { x, y, width, height } = world.fuseBox
    const room = roomAt(world, { x: x + width / 2, y: y + height })
    const area = areaOf(world.fuseBox, config)
    marks.set(`fuses ${room}`, addRound("fuses", room, area))
  }
  // From each of its two rooms, as its wall is another there
  for (const [name, room] of Object.entries(world.rooms)) {
    for (const door of doorPlaces(room, config)) {
      const mark = addRound("door", door.id!, areaOfDoor(door))
      marks.set(`${name} ${door.id}`, mark)
    }
  }
  const roundGuest = made(somebody(), SHARE.goal)
  /** They are used again and again, for whoever wants something. */
  const guestMarks = [add(roundGuest, "guest")]

  /** Gives the ids of the guests who want what they have in hand. */
  const showFor = (state: GameState, playerId: string) => {
    for (const mark of marks.values()) mark.visible = false
    const player = state.players.find(({ id }) => id === playerId)
    const { goals, door } = player
      ? whereItGoes(world, state, player, config)
      : { goals: [], door: null }
    for (const { kind, id } of goals) {
      const mark = marks.get(`${kind} ${id}`)
      if (mark) mark.visible = true
    }
    if (player && door !== null)
      marks.get(`${roomAt(world, player.place)} ${door}`)!.visible = true
    return goals.flatMap(({ kind, id }) => (kind === "guest" ? [id] : []))
  }

  return {
    group,
    show({ previous, current, alpha }, playerId, seconds, isCalm) {
      const guests = showFor(current, playerId)
      guests.forEach((id, i) => {
        const placeIn = (state: GameState) =>
          state.guests.find((guest) => guest.id === id)?.place
        const at = placeBetween(placeIn(previous), placeIn(current)!, alpha)
        guestMarks[i] ??= add(roundGuest, "guest")
        guestMarks[i].position.copy(toSpace(at, 0, config))
      })
      guestMarks.forEach((mark, i) => {
        mark.visible = i < guests.length
      })
      const turn = (2 * Math.PI * seconds) / PULSE.seconds
      const pulse = isCalm ? 1 : 1 - PULSE.by * (0.5 - 0.5 * Math.cos(turn))
      for (const { materials } of all)
        for (const { uniforms } of materials) uniforms.uPulse.value = pulse
    },
    dispose() {
      for (const { materials } of all) {
        ;(materials[0].uniforms.tOutline.value as DataTexture).dispose()
        for (const material of materials) material.dispose()
      }
    },
  }
}
