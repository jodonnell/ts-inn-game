import {
  Group,
  Mesh,
  PlaneGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import { isWithin } from "@/src/sim/reach"
import type { Floor, Point, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, overlap } from "./areas"
import { FURNITURE } from "./furniture"
import { hangingShapes } from "./hangings"
import { ornamentShapes } from "./ornaments"
import { partsByWall } from "./inView"
import {
  MOULDING,
  TRIM,
  wallBodies,
  wallFaceShapes,
  wallShapes,
} from "./panelling"
import type { Pattern } from "./patterns"
import { rugsOf } from "./rugs"
import {
  ball,
  block,
  cover,
  facingCamera,
  join,
  POLISHED,
  raised,
  rod,
  type Area,
} from "./shapes"
import { WALL_THICKNESS } from "./view"
import {
  DOOR,
  doorPlaces,
  frontPanes,
  wallPieces,
  type DoorPlace,
  type SharedWall,
} from "./walls"

/*
 * Everything in a room that never changes, in plain shapes.
 */

const DOOR_COLOR = 0x7a4634
/** Of a doorway, where nothing behind it is drawn. */
const DARK = 0x0a0705
const BRASS = 0xf2c14e

/** What each kind of floor is laid with, in its colour. */
const FLOORS: Readonly<
  Record<Floor["kind"], Readonly<{ pattern: Pattern; color: number }>>
> = {
  hallway: { pattern: "boards", color: 0x785349 },
  bedroom: { pattern: "boards", color: 0x7d594b },
  bathroom: { pattern: "tiles", color: 0xf4f7f6 },
  manager: { pattern: "boards", color: 0x75584a },
  lobby: { pattern: "boards", color: 0x745046 },
  street: { pattern: "cobbles", color: 0x9c968d },
}

/** What the floor of a room looks like at a point of it. */
export const patternAt = ({ floors }: RoomMap, point: Point): Pattern =>
  FLOORS[(floors.find((floor) => isWithin(point, floor)) ?? floors[0]).kind]
    .pattern

const floorShape = (floor: Floor, config: Config) => {
  const { pattern, color } = FLOORS[floor.kind]
  return cover(block(areaOf(floor, config), -0.1, 0.1, color, 0), pattern, 0.95)
}

/** A low sill where a door is, or where one kind of floor meets another. */
const SILL = { height: 0.02, reach: 0.09, color: 0x8a4a34 }

const sillShapes = (room: RoomMap, config: Config) => {
  const floors = room.floors.map((floor) => ({
    kind: floor.kind,
    area: areaOf(floor, config),
  }))
  const atDoors = doorPlaces(room, config).map(
    ({ facing, wall, middle }): Area => {
      const start = middle - DOOR.width / 2
      if (facing === "south") {
        return { x: start, z: wall - 0.05, width: DOOR.width, depth: 0.2 }
      }
      // All the way through an open one
      if (facing === "north") {
        const depth = 0.15 + WALL_THICKNESS
        return { x: start, z: wall - 0.15, width: DOOR.width, depth }
      }
      const isOpen = facing === "west"
      return {
        ...{ z: start, depth: DOOR.width },
        x: wall - (isOpen ? 0.15 : 0.05),
        // All the way through an open one
        width: isOpen ? 0.15 + WALL_THICKNESS : 0.2,
      }
    },
  )
  const between = floors.flatMap((one, index) =>
    floors.slice(index + 1).flatMap((other) => {
      if (one.kind === other.kind) return []
      const sides = [
        overlap(inset(one.area, -SILL.reach), other.area),
        overlap(inset(other.area, -SILL.reach), one.area),
      ].filter((side) => side !== null)
      return sides.length > 0 ? [around(sides)] : []
    }),
  )
  return [...atDoors, ...between].map((area) => {
    const sill = block(area, -0.05, 0.05 + SILL.height, SILL.color, 0)
    return cover(sill, "wood", 0.8, area.depth > area.width)
  })
}

const wooden = (shape: BufferGeometry) => cover(shape, "wood", 0.6, true)
const painted = (shape: BufferGeometry) => cover(shape, "plain", 0.5)

/** The frame of a door in a wall that faces south, around this spot of it. */
const frameShapes = (middle: number, z: number) => {
  const { width, height, frame } = DOOR
  const x = middle - width / 2
  const at = (from: number, size: number, depth: number): Area => ({
    ...{ x: x + from, z, width: size, depth },
  })
  return [
    ...[-frame, width].flatMap((from) => [
      painted(block(at(from, frame, 0.09), 0, height, TRIM, 0)),
      // A taller foot to each post, as deep as the skirting beside it
      painted(block(at(from - 0.01, frame + 0.02, 0.11), 0, 0.2, TRIM, 0)),
    ]),
    painted(block(at(-frame, width + 2 * frame, 0.09), height, frame, TRIM, 0)),
    painted(
      block(
        at(-frame - 0.04, width + 2 * frame + 0.08, 0.14),
        // Up to the moulding, or the wall between would be a line of dots
        ...([height + frame, MOULDING - height - frame, TRIM, 0] as const),
      ),
    ),
  ]
}

type KnobSide = "left" | "right"

/** A door in it, with four panels, and its knob on the right unless it says. */
const innerDoor = (middle: number, z: number, knobOn: KnobSide = "right") => {
  const { width, height } = DOOR
  const x = middle - width / 2
  const panel = (from: number, bottom: number, tall: number) =>
    wooden(
      raised(
        { x: x + from, z, width: 0.43, depth: 0.055 },
        ...([bottom, tall, 0xa5583a, "south", 0.05] as const),
      ),
    )
  const knob = knobOn === "right" ? x + width - 0.1 : x + 0.1
  return [
    wooden(block({ x, z, width, depth: 0.03 }, 0, height, DOOR_COLOR, 0)),
    ...[0.16, 0.71].flatMap((from) => [
      panel(from, 0.18, 0.5),
      panel(from, 0.83, 0.68),
    ]),
    ...[
      block(
        { x: knob - 0.045, z, width: 0.09, depth: 0.04 },
        ...([0.7, 0.26, BRASS, 0] as const),
      ),
      ball({ x: knob, z: z + 0.11 }, 0.86, 0.065, BRASS),
    ].map((shape) => cover(shape, "plain", POLISHED)),
  ]
}

const FRONT_DOOR = { wood: 0x24504a, panel: 0x2f6a60, glass: 0x8fb4c6 }

/**
 * A wide leaf, with a panel low down and glass over it, in six lights, and a
 * handle on the right unless it says. The glass that shines is `frontGlass`.
 */
const frontDoor = (middle: number, z: number, knobOn: KnobSide = "right") => {
  const { width, height } = DOOR
  const x = middle - width / 2
  const panes = frontPanes({ middle })
  const glass = { x: panes[0].from, z, width: panes[1].to - panes[0].from }
  const { bottom, top, out } = panes[0]
  const tall = top - bottom
  const bar = (at: number) =>
    wooden(
      block(
        { ...glass, depth: 0.05 },
        ...([at, 0.035, FRONT_DOOR.wood, 0] as const),
      ),
    )
  const aside = (knobOn === "right" ? 1 : -1) * (width / 2 - 0.12)
  const handle = { x: middle + aside, z: z + 0.042 }
  return [
    wooden(
      block(
        { x, z, width, depth: 0.03 },
        ...([0, height, FRONT_DOOR.wood, 0] as const),
      ),
    ),
    wooden(
      raised(
        { ...glass, depth: 0.055 },
        ...([0.18, 0.42, FRONT_DOOR.panel, "south", 0.05] as const),
      ),
    ),
    cover(
      block(
        { ...glass, depth: out },
        ...([bottom, tall, FRONT_DOOR.glass, 0] as const),
      ),
      ...(["plain", 2] as const),
    ),
    ...[bottom + tall / 3, bottom + (2 * tall) / 3].map(bar),
    // Down the middle of the glass
    wooden(
      block(
        { x: middle - 0.0175, z, width: 0.035, depth: 0.05 },
        ...([bottom, tall, FRONT_DOOR.wood, 0] as const),
      ),
    ),
    cover(
      rod(
        [
          [handle.x, 0.62, handle.z],
          [handle.x, 0.92, handle.z],
        ],
        ...([0.022, BRASS, 1] as const),
      ),
      ...(["plain", POLISHED] as const),
    ),
  ]
}

/** The glass of the front door that shows the weather, just before its leaf. */
const frontGlass = (middle: number, z: number) =>
  frontPanes({ middle }).map(({ from, to, bottom, top, out }) =>
    new PlaneGeometry(to - from, top - bottom).translate(
      (from + to) / 2,
      (bottom + top) / 2,
      z + out + 0.002,
    ),
  )

/**
 * The frame of a doorway in the wall on the right: a post to each side and a
 * lintel over them, as tall as the frame of any door though the wall is low.
 */
const doorwayFrame = ({ wall: x, middle }: DoorPlace) => {
  const { width, height, frame } = DOOR
  const north = middle - width / 2
  const across = { x: x - 0.03, width: WALL_THICKNESS + 0.06 }
  const wide = { x: x - 0.06, width: WALL_THICKNESS + 0.12 }
  const long = width + 2 * frame
  const post = (z: number) =>
    painted(block({ ...across, z, depth: frame }, -0.1, 0.1 + height, TRIM, 0))
  return [
    ...[north - frame, north + width].map(post),
    painted(
      block(
        { ...across, z: north - frame, depth: long },
        height,
        frame,
        TRIM,
        0,
      ),
    ),
    painted(
      block(
        { ...wide, z: north - frame - 0.03, depth: long + 0.06 },
        ...([height + frame, 0.06, TRIM, 0.015] as const),
      ),
    ),
  ]
}

/** How far past a low wall the middle of a door in it is, clear of its frame. */
const PAST_FRAME = WALL_THICKNESS + 0.06

/**
 * A leaf that faces south, shut, with its other side as it looks from there:
 * one sees either, as the door is shut or open.
 */
const twoSided = (
  makeLeaf: typeof innerDoor,
  middle: number,
  z: number,
  knobOn: KnobSide,
) => [
  ...makeLeaf(middle, z, knobOn),
  ...makeLeaf(0, 0, knobOn === "right" ? "left" : "right").map((shape) =>
    shape.rotateY(Math.PI).translate(middle, 0, z),
  ),
]

/**
 * A doorway in the wall on the right, which one sees from behind. Its door
 * opens to the outside, at its north end, where it hides nothing of the doorway.
 */
const openDoorway = (door: DoorPlace): Drawing => {
  const { wall, middle } = door
  const x = wall + PAST_FRAME
  // Turned to the east, what was to the east is to the north.
  const hinge = { x: -middle + DOOR.width / 2, z: x }
  const shut = twoSided(innerDoor, -middle, x, "left")
  return {
    ...{ fixed: [], frame: doorwayFrame(door) },
    leaf: {
      shapes: fromHinge(shut, hinge).map((shape) => shape.rotateY(Math.PI / 2)),
      hinge: { x, z: middle - DOOR.width / 2 },
      turn: Math.PI / 2,
    },
  }
}

/**
 * A doorway in the wall at the front, like one on the right. Its door opens to
 * the outside at its west end, where it hides nothing of the doorway.
 */
const frontDoorway = (door: DoorPlace): Drawing => {
  const { wall, middle, isFront } = door
  const hinge = { x: middle - DOOR.width / 2, z: wall + PAST_FRAME }
  const makeLeaf = isFront ? frontDoor : innerDoor
  return {
    fixed: [],
    // That of a doorway on the right, turned: what was to the east is to the south.
    frame: doorwayFrame({ ...door, middle: -middle }).map((shape) =>
      shape.rotateY(-Math.PI / 2),
    ),
    leaf: {
      shapes: fromHinge(twoSided(makeLeaf, middle, hinge.z, "right"), hinge),
      ...{ hinge, turn: -Math.PI / 2 },
    },
  }
}

/** The leaf of a door to another room, which turns on its hinge. */
type Leaf = Readonly<{
  /** Shut, from its hinge. */
  shapes: BufferGeometry[]
  hinge: Readonly<{ x: number; z: number }>
  /** How far it turns to stand open, anticlockwise from above. */
  turn: number
  /** What is seen through it while it is open, if not what is behind. */
  opening?: BufferGeometry
  /** Its glass that shows the weather, from its hinge, if it has any. */
  glass?: BufferGeometry[]
}>

/**
 * A door as it is drawn: what stays put, and its leaf if that turns. The frame of
 * one in a low wall is apart, as one sees through it while it hides someone.
 */
type Drawing = Readonly<{
  fixed: BufferGeometry[]
  frame?: BufferGeometry[]
  leaf?: Leaf
}>

/** The shapes of a leaf from its hinge, and turned by so much. */
const fromHinge = (
  shapes: readonly BufferGeometry[],
  { x, z }: Leaf["hinge"],
  turn = 0,
) => shapes.map((shape) => shape.translate(-x, 0, -z).rotateY(turn))

const drawDoor = (door: DoorPlace): Drawing => {
  const { facing, middle, wall, isFront } = door
  if (facing === "west") return openDoorway(door)
  if (facing === "north") return frontDoorway(door)
  const { width } = DOOR
  /**
   * Dark, where its leaf was: the room behind isn't drawn, and the paper of the
   * wall behind the door would look like a door painted on it.
   */
  const opening = (at: number) =>
    cover(
      block(
        { x: at - width / 2, z: wall, width, depth: 0.01 },
        ...([0, DOOR.height, DARK, 0] as const),
      ),
      ...(["plain", 0] as const),
    )
  // On the face of its leaf, which turns into the room
  const z = wall + 0.03
  if (facing === "south") {
    const hinge = { x: middle - width / 2, z }
    const makeLeaf = isFront ? frontDoor : innerDoor
    const shapes = twoSided(makeLeaf, middle, wall, "right")
    return {
      fixed: frameShapes(middle, wall),
      leaf: {
        shapes: fromHinge(shapes, hinge),
        ...{ hinge, turn: -Math.PI / 2, opening: opening(middle) },
        ...(isFront && { glass: fromHinge(frontGlass(middle, wall), hinge) }),
      },
    }
  }
  // Turned to the east, what was to the west is to the south. Its hinge is at
  // the north end, as that of the doorway it meets on the other side is.
  const quarter = (shape: BufferGeometry) => shape.rotateY(Math.PI / 2)
  const hinge = { x: -middle + width / 2, z }
  return {
    fixed: frameShapes(-middle, wall).map(quarter),
    leaf: {
      shapes: fromHinge(twoSided(innerDoor, -middle, wall, "left"), hinge).map(
        quarter,
      ),
      ...{ hinge: { x: hinge.z, z: -hinge.x }, turn: Math.PI / 2 },
      opening: quarter(opening(-middle)),
    },
  }
}

/** The leaf of a door, as it is built in a room: it turns on its hinge. */
type HungLeaf = Readonly<{
  id: string
  pivot: Group
  turn: number
  /** It leads into a room that is drawn while it is open. */
  isThrough: boolean
  /** Shown while it is open. */
  opening?: Mesh
  /** Its frame, if it is in a low wall. */
  frame?: Object3D
}>

/** A door in a low wall, which stands taller than it and so may hide someone. */
export type StandingDoor = Pick<HungLeaf, "id" | "pivot" | "turn"> &
  Readonly<{ frame: Object3D }>

/** The doors in the low walls of a room that is built. */
export const standingDoors = (room: Group): StandingDoor[] =>
  (doorsOf.get(room) ?? []).flatMap(({ id, pivot, turn, frame }) =>
    frame ? [{ id, pivot, turn, frame }] : [],
  )

/** The leaves of the doors of each room that is built. */
const doorsOf = new WeakMap<Group, readonly HungLeaf[]>()

/** The groups of each wall that a room shares, by the id of its door. */
type SharedParts = Readonly<{
  id: string
  side: Group
  wall: Group
  through: Group
}>

const partsOf = new WeakMap<Group, readonly SharedParts[]>()

/** What lies or hangs so flat that its shadow would hardly be seen. */
const SHADOWLESS = ["floor", "rugs", "hangings"]

/**
 * Under a doorway, between the sills of its two rooms and a little lower, for
 * when one sees through it.
 */
const thresholdShape = (doorway: Area) =>
  cover(
    block(doorway, -0.06, 0.05 + SILL.height, SILL.color, 0),
    "wood",
    0.8,
    doorway.depth > doorway.width,
  )

/**
 * A room as it stands at any time, in meshes named for what they show. Each
 * wall it shares with the room beyond a door has groups of its own, by the id
 * of the door: `side` with what is on it, `wall` with the wall as this room
 * has it, and `through` with the whole wall as this room cuts it, with a way
 * through. See `showDoors`. The glass of a door that shows the weather is of
 * `pane`, as that of windows is.
 */
export const buildRoom = (
  room: RoomMap,
  material: Material,
  config = CONFIG,
  shared: readonly SharedWall[] = [],
  pane: Material = material,
): Group => {
  const { scenery } = room
  const drawings = doorPlaces(room, config).map((door) => ({
    door,
    drawing: drawDoor(door),
  }))
  const { apart, on } = partsByWall(room, shared, config)
  const walls = wallPieces(room, shared, config)
  const isShared = (id?: string) => shared.some((each) => each.id === id)
  // What is in front comes first, so that little is drawn and then hidden.
  const parts = {
    furniture: [...room.furniture, ...scenery.standing].flatMap((piece) =>
      FURNITURE[piece.kind](areaOf(piece, config)),
    ),
    ornaments: ornamentShapes(room),
    hangings: hangingShapes(apart, room),
    doors: drawings
      .filter(({ door }) => !isShared(door.id))
      .flatMap(({ drawing }) => drawing.fixed),
    walls: wallShapes(room, config, walls.plain),
    rugs: rugsOf(
      scenery.rugs.map((rug) => ({
        ...{ kind: rug.kind, area: areaOf(rug, config) },
      })),
    ),
    floor: [
      ...room.floors.map((floor) => floorShape(floor, config)),
      ...sillShapes(room, config),
    ],
  }
  const group = new Group()
  const leaves: HungLeaf[] = []
  doorsOf.set(group, leaves)
  const addParts = (
    to: Group,
    pieces: Readonly<Record<string, BufferGeometry[]>>,
  ) => {
    for (const [name, shapes] of Object.entries(pieces)) {
      if (shapes.length === 0) continue
      const isFlat = SHADOWLESS.includes(name)
      const shape = join(shapes)
      const mesh = new Mesh(isFlat ? facingCamera(shape) : shape, material)
      mesh.name = name
      mesh.castShadow = !isFlat
      mesh.receiveShadow = true
      // So that the graphics card can take it in before it is in view.
      mesh.frustumCulled = false
      to.add(mesh)
    }
  }
  addParts(group, parts)
  const others = [...walls.plain, ...Object.values(walls.thin).flat()]
  const sharedParts: SharedParts[] = []
  for (const { id } of shared) {
    const named = (name: string) => {
      const part = new Group()
      part.name = `${name} ${id}`
      group.add(part)
      return part
    }
    const doorway = room.doors.find((door) => door.id === id)?.doorway
    const side = named("side")
    addParts(side, {
      hangings: hangingShapes(on[id], room),
      doors: drawings
        .filter(({ door }) => door.id === id)
        .flatMap(({ drawing }) => drawing.fixed),
      walls: wallFaceShapes(room, config, walls.thin[id]),
    })
    const wall = named("wall")
    addParts(wall, {
      walls: wallBodies(room, config, walls.thin[id], others),
    })
    const through = named("through")
    through.visible = false
    addParts(through, {
      walls: wallBodies(room, config, walls.thick[id], others),
      floor: doorway ? [thresholdShape(areaOf(doorway, config))] : [],
    })
    sharedParts.push({ id, side, wall, through })
  }
  partsOf.set(group, sharedParts)
  for (const [index, { door, drawing }] of drawings.entries()) {
    const { id } = door
    const isThrough = room.doors[index]?.doorway !== undefined
    const { leaf: turning } = drawing
    // With what else is on its wall, if the room shares that
    const beside = sharedParts.find((part) => part.id === id)?.side ?? group
    if (drawing.frame) addParts(beside, { frame: drawing.frame })
    const frame = drawing.frame && beside.children.at(-1)
    if (id === undefined || !turning) continue
    const pivot = new Group()
    pivot.name = `door ${id}`
    pivot.position.set(turning.hinge.x, 0, turning.hinge.z)
    const opening = turning.opening && new Mesh(turning.opening, material)
    if (opening) {
      opening.name = "opening"
      opening.visible = false
      opening.frustumCulled = false
      group.add(opening)
    }
    leaves.push({ id, pivot, turn: turning.turn, isThrough, opening, frame })
    const leaf = new Mesh(join(turning.shapes), material)
    leaf.name = "leaf"
    leaf.castShadow = true
    leaf.receiveShadow = true
    leaf.frustumCulled = false
    pivot.add(leaf)
    if (turning.glass) {
      const glass = new Mesh(join(turning.glass), pane)
      glass.name = "panes"
      glass.receiveShadow = true
      glass.frustumCulled = false
      pivot.add(glass)
    }
    group.add(pivot)
  }
  return group
}

/**
 * How a door of a room is seen: from that room, with the room beyond drawn
 * while it is open; from the room beyond, which draws the door instead; or with
 * nothing drawn beyond it.
 */
export type DoorSide = "own" | "beyond" | "apart"

/** Sets every door of a built room open or shut, as these say, at once. */
export const showDoors = (
  room: Group,
  doors: Readonly<Record<string, boolean>>,
  sideOf: (id: string) => DoorSide = () => "apart",
  /** How far each door has swung open, from 0 to 1, if it is swinging. */
  openOf: (id: string) => number = (id) => (doors[id] === true ? 1 : 0),
) => {
  const leaves = doorsOf.get(room) ?? []
  const parts = partsOf.get(room) ?? []
  // Every frame, so with nothing made anew
  for (let i = 0; i < parts.length; i += 1) {
    const { id, side: things, wall, through } = parts[i]
    const isOpen = doors[id] === true
    const side = isOpen ? sideOf(id) : "apart"
    things.visible = side !== "beyond"
    wall.visible = side === "apart"
    through.visible = side === "own"
  }
  for (let i = 0; i < leaves.length; i += 1) {
    const { id, pivot, turn, isThrough, opening } = leaves[i]
    const isOpen = doors[id] === true
    const side = sideOf(id)
    pivot.visible = side !== "beyond"
    pivot.rotation.y = turn * openOf(id)
    // Dark only where nothing is drawn behind it, also as it swings shut
    const isDrawnBehind =
      isOpen && (side === "beyond" || (side === "own" && isThrough))
    if (opening) opening.visible = openOf(id) > 0 && !isDrawnBehind
  }
}
