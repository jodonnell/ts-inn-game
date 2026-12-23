import type { GameState } from "@/src/sim/state"
import {
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import { isWithin } from "@/src/sim/reach"
import { isBroken, type LooseBoard, type Web } from "@/src/sim/disrepair"
import type { Floor, Point, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, overlap } from "./areas"
import { webShape } from "./cobwebs"
import { GOOD, type Condition, type RoomCondition } from "./condition"
import {
  doorwayFrame,
  frameShapes,
  frontGlass,
  leafShapes,
  openingShape,
  type KnobSide,
  type LeafKind,
} from "./doors"
import { furnitureShapes } from "./furniture"
import { hangingShapes } from "./hangings"
import { looseBoardShapes } from "./looseBoards"
import { ornamentShapes } from "./ornaments"
import { createPatchwork } from "./patchwork"
import { partsByWall } from "./inView"
import { wallBodies, wallFaceShapes, wallShapes } from "./panelling"
import type { Pattern } from "./patterns"
import { rugsOf } from "./rugs"
import { block, cover, facingCamera, join, mixed, type Area } from "./shapes"
import { WALL_THICKNESS } from "./view"
import { threadbare } from "./wear"
import {
  DOOR,
  doorPlaces,
  isOnShared,
  wallPieces,
  type DoorPlace,
  type SharedWall,
} from "./walls"

/*
 * Everything in a room that never changes, in plain shapes.
 */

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

/** What is left of the colour of boards that are worn, and of tiles. */
const worn = (color: number) => mixed(color, 0x6d625a, 0.4)

const lookOf = ({ kind }: Floor, condition: Condition) => {
  const look = FLOORS[kind]
  if (condition === "good" || look.pattern !== "boards") return look
  return { pattern: "wornBoards", color: worn(look.color) } as const
}

const floorShape = (floor: Floor, config: Config, condition: Condition) => {
  const { pattern, color } = lookOf(floor, condition)
  return cover(block(areaOf(floor, config), -0.1, 0.1, color, 0), pattern, 0.95)
}

/** What a board that was repaired goes by among the pieces that are drawn. */
const mendedIdOf = (id: string) => `mended ${id}`

/**
 * The boards that are loose, or gone, as light as where people walk, and each of them as
 * it is once it is repaired.
 */
const boardPieces = ({ boards = [], floors }: RoomMap, config: Config) => {
  const color = mixed(worn(FLOORS[floors[0].kind].color), 0xffffff, 0.08)
  const shapeOf = (board: LooseBoard) =>
    facingCamera(join([...looseBoardShapes(board, color, config)]))
  return boards.flatMap((board) => {
    const { id } = board
    const mended = { ...board, kind: "mended" } as const
    return [
      ...(isBroken(board) ? [{ id, shape: shapeOf(board) }] : []),
      { id: mendedIdOf(id), shape: shapeOf(mended) },
    ]
  })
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

/** How far past a low wall the middle of a door in it is, clear of its frame. */
const PAST_FRAME = WALL_THICKNESS + 0.06

/** The doors that only managers use have a porthole, and no guest's has. */
const kindOf = ({ id = "", isFront }: DoorPlace): LeafKind => {
  if (isFront) return "front"
  return /\broom-\d/.test(id) ? "plain" : "porthole"
}

/**
 * A leaf that faces south, shut, with its other side as it looks from there:
 * one sees either, as the door is shut or open.
 */
const twoSided = (
  kind: LeafKind,
  middle: number,
  z: number,
  knobOn: KnobSide,
) => [
  ...leafShapes(kind, middle, z, knobOn),
  ...leafShapes(kind, 0, 0, knobOn === "right" ? "left" : "right").map(
    (shape) => shape.rotateY(Math.PI).translate(middle, 0, z),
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
  const shut = twoSided(kindOf(door), -middle, x, "left")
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
  const { wall, middle } = door
  const hinge = { x: middle - DOOR.width / 2, z: wall + PAST_FRAME }
  return {
    fixed: [],
    // That of a doorway on the right, turned: what was to the east is to the south.
    frame: doorwayFrame({ ...door, middle: -middle }).map((shape) =>
      shape.rotateY(-Math.PI / 2),
    ),
    leaf: {
      shapes: fromHinge(
        twoSided(kindOf(door), middle, hinge.z, "right"),
        hinge,
      ),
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
  // On the face of its leaf, which turns into the room
  const z = wall + 0.03
  if (facing === "south") {
    const hinge = { x: middle - width / 2, z }
    const shapes = twoSided(kindOf(door), middle, wall, "right")
    return {
      fixed: frameShapes(middle, wall, isFront),
      leaf: {
        shapes: fromHinge(shapes, hinge),
        ...{ hinge, turn: -Math.PI / 2, opening: openingShape(middle, wall) },
        ...(isFront && { glass: fromHinge(frontGlass(middle, wall), hinge) }),
      },
    }
  }
  // Turned to the east, what was to the west is to the south. Its hinge is at
  // the north end, as that of the doorway it meets on the other side is.
  const quarter = (shape: BufferGeometry) => shape.rotateY(Math.PI / 2)
  const hinge = { x: -middle + width / 2, z }
  return {
    fixed: frameShapes(-middle, wall, isFront).map(quarter),
    leaf: {
      shapes: fromHinge(
        twoSided(kindOf(door), -middle, wall, "left"),
        hinge,
      ).map(quarter),
      ...{ hinge: { x: hinge.z, z: -hinge.x }, turn: Math.PI / 2 },
      opening: quarter(openingShape(-middle, wall)),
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

type Patchwork = ReturnType<typeof createPatchwork>
/** What comes and goes in each room that is built: its cobwebs, and its broken boards. */
const disrepairOf = new WeakMap<
  Group,
  Readonly<{ cobwebs: Patchwork[]; boards: Patchwork | null; old: string[] }>
>()

/**
 * Shows the cobwebs that hang in a room that was built, and none that is swept away, and
 * its boards broken or repaired.
 */
export const showDisrepair = (
  room: Group,
  { webs, boards }: Pick<GameState, "webs" | "boards">,
) => {
  const has = disrepairOf.get(room)
  if (!has) return
  for (const each of has.cobwebs)
    each.show((id) => !Object.hasOwn(webs, id) || !("backAt" in webs[id]))
  const drawn = new Set([
    ...has.old,
    ...Object.keys(boards).filter((id) => boards[id] === "mended"),
  ])
  const mended = new Set([...drawn].map(mendedIdOf))
  has.boards?.show((id) =>
    id.startsWith(mendedIdOf("")) ? mended.has(id) : !drawn.has(id),
  )
}

/** What lies or hangs so flat that its shadow would hardly be seen. */
const SHADOWLESS = ["floor", "boards", "rugs", "hangings"]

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

/** The id of the door in the wall that a web hangs on, if its room shares that one. */
const sharedWallOf = (
  { kind, on }: Web,
  shared: readonly SharedWall[],
  config: Config,
): string | undefined => {
  // A bit along the wall from its corner, which may be past the end of it
  const by = { corner: 0.1, along: 0, end: -0.1 }[kind] * config.unitsPerTile
  const at = on.facing === "south" ? { x: on.x + by } : { y: on.y + by }
  return shared.find(({ areas }) => isOnShared(areas, { ...on, ...at }, config))
    ?.id
}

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
  condition: RoomCondition = GOOD,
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
      furnitureShapes(piece.kind, areaOf(piece, config), condition.furniture),
    ),
    ornaments: ornamentShapes(room),
    hangings: hangingShapes(apart, room, condition.walls),
    doors: drawings
      .filter(({ door }) => !isShared(door.id))
      .flatMap(({ drawing }) => drawing.fixed),
    walls: wallShapes(room, config, walls.plain, walls.plain, condition.walls),
    rugs: rugsOf(
      scenery.rugs.map((rug) => ({
        ...{ kind: rug.kind, area: areaOf(rug, config) },
      })),
    ).map((rug) =>
      condition.furniture === "worn" ? threadbare(rug, 0.18) : rug,
    ),
    floor: [
      ...room.floors.map((floor) => floorShape(floor, config, condition.floor)),
      ...sillShapes(room, config),
    ],
  }
  const group = new Group()
  const leaves: HungLeaf[] = []
  doorsOf.set(group, leaves)
  const addMesh = (to: Group, name: string, shape: BufferGeometry) => {
    const mesh = new Mesh(shape, material)
    mesh.name = name
    mesh.castShadow = !SHADOWLESS.includes(name)
    mesh.receiveShadow = true
    // So that the graphics card can take it in before it is in view.
    mesh.frustumCulled = false
    to.add(mesh)
  }
  const addParts = (
    to: Group,
    pieces: Readonly<Record<string, BufferGeometry[]>>,
  ) => {
    for (const [name, shapes] of Object.entries(pieces)) {
      if (shapes.length === 0) continue
      const isFlat = SHADOWLESS.includes(name)
      const shape = join(shapes)
      addMesh(to, name, isFlat ? facingCamera(shape) : shape)
    }
  }
  const cobwebs: Patchwork[] = []
  /** Those on the wall it shares by this door, or else on none, if nobody has dusted. */
  const addWebs = (to: Group, wall?: string) => {
    const here = (room.webs ?? []).filter(
      (web) => sharedWallOf(web, shared, config) === wall,
    )
    if (condition.cobwebs === "good" || here.length === 0) return
    const webs = createPatchwork(
      here.map((web) => ({ id: web.id, shape: webShape(room, web, config) })),
    )
    cobwebs.push(webs)
    addMesh(to, "cobwebs", webs.shape)
  }
  addParts(group, parts)
  const pieces = condition.floor === "worn" ? boardPieces(room, config) : []
  const boards = pieces.length > 0 ? createPatchwork(pieces) : null
  if (boards) addMesh(group, "boards", boards.shape)
  const old = (room.boards ?? []).filter((board) => !isBroken(board))
  disrepairOf.set(group, { cobwebs, boards, old: old.map(({ id }) => id) })
  // Whoever builds one without a game sees it as it is at first.
  showDisrepair(group, { webs: {}, boards: {} })
  addWebs(group)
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
      hangings: hangingShapes(on[id], room, condition.walls),
      doors: drawings
        .filter(({ door }) => door.id === id)
        .flatMap(({ drawing }) => drawing.fixed),
      walls: wallFaceShapes(room, config, walls.thin[id], condition.walls),
    })
    addWebs(side, id)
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
