import { atOnce } from "@/src/sim/bits"
import {
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import { isBroken, type LooseBoard, type Web } from "@/src/sim/disrepair"
import { isWithin } from "@/src/sim/reach"
import { cut } from "@/src/sim/walking"
import type { GameState } from "@/src/sim/state"
import type { Floor, Point, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, overlap } from "./areas"
import { webShape } from "./cobwebs"
import { GOOD, type Condition, type RoomCondition } from "./condition"
import { drawDoor, type Drawing } from "./doorDrawings"
import { furnitureShapes, piecesOf } from "./furniture"
import { hangingShapes } from "./hangings"
import { partsByWall } from "./inView"
import { looseBoardShapes } from "./looseBoards"
import { ornamentShapes } from "./ornaments"
import { wallBodies, wallFaceShapes, wallFoots, wallShapes } from "./panelling"
import { createPatchwork } from "./patchwork"
import type { Pattern } from "@/src/shared/render/patterns"
import { readyMesh, SHADED } from "@/src/shared/render/readyMesh"
import { rugsOf } from "./rugs"
import {
  block,
  cover,
  facingCamera,
  join,
  mixed,
  type Area,
} from "@/src/shared/render/shapes"
import { depthOf, descentShapes, maskBelow, stairsShapes } from "./stairs"
import { createMask } from "@/src/shared/render/surfaces"
import { WALL_THICKNESS } from "./view"
import {
  DOOR,
  doorPlaces,
  isOnShared,
  LOW_WALL_HEIGHT,
  wallPieces,
  type DrawnWall,
  type SharedWall,
  type DoorPlace,
} from "./walls"
import { threadbare } from "./wear"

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
  kitchen: { pattern: "tiles", color: 0xe9dcc0 },
  passage: { pattern: "boards", color: 0x785349 },
  bar: { pattern: "boards", color: 0x6b4236 },
  cellar: { pattern: "cobbles", color: 0x7d766c },
}
/** How much they shine: all are varnished, glazed or wet but for one. */
const GLOSS: Partial<Record<Floor["kind"], number>> = { cellar: 0.12 }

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
  const shape = block(areaOf(floor, config), -0.1, 0.1, color, 0)
  return cover(shape, pattern, GLOSS[floor.kind] ?? 0.95)
}

/** The floors of a room without the holes in them, where stairs go down. */
const floorsOf = ({ floors, stairs = [] }: RoomMap): readonly Floor[] =>
  stairs
    .filter(({ leads }) => leads === "down")
    .reduce<readonly Floor[]>(
      (left, { steps }) =>
        left.flatMap((floor) =>
          cut(floor, steps).map((piece) => ({ ...floor, ...piece })),
        ),
      floors,
    )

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

/** The groups of each wall that a room shares, by the id of its door. */
type SharedParts = Readonly<{
  id: string
  side: Group
  wall: Group
  through: Group
}>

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
 * How a door of a room is seen: from that room, with the room beyond drawn
 * while it is open; from the room beyond, which draws the door instead; or with
 * nothing drawn beyond it.
 */
export type DoorSide = "own" | "beyond" | "apart"

/** Sets every door of a room open or shut: see `showDoors` of a `BuiltRoom`. */
const setDoors = (
  leaves: readonly HungLeaf[],
  parts: readonly SharedParts[],
  doors: Readonly<Record<string, boolean>>,
  sideOf: (id: string) => DoorSide,
  openOf: (id: string) => number,
) => {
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

/** A room that is built, in meshes named for what they show. */
export type BuiltRoom = Readonly<{
  group: Group
  /** The group for what stands on its floor, which may be lower than its doors: from there up. */
  onFloor: Group
  /** Its furniture, if it has any. */
  furniture?: Object3D
  /** What is on each of its walls, and the group that goes in. */
  walls: readonly Readonly<{ part: RoomMap; into: Group }>[]
  /**
   * The group for something on its walls: that of a wall it shares with another room, if
   * it is on one, which goes while the room beyond draws that wall.
   */
  groupFor: (thing: Parameters<typeof isOnShared>[1]) => Group
  /** The group for what is on the wall of this door. */
  sideOf: (id: string) => Group
  /** The leaf of this door, from its hinge, which it turns on. */
  leafOf: (id: string) => Group
  /** The doors in its low walls. */
  standingDoors: readonly StandingDoor[]
  /** Sets every door open or shut, as these say, at once. */
  showDoors: (
    doors: Readonly<Record<string, boolean>>,
    sideOf?: (id: string) => DoorSide,
    /** How far each door has swung open, from 0 to 1, if it is swinging. */
    openOf?: (id: string) => number,
  ) => void
  /**
   * Shows the cobwebs that hang there, and none that is swept away, and its boards broken
   * or repaired.
   */
  showDisrepair: (state: Pick<GameState, "webs" | "boards">) => void
}>

const isLowWall = ({ height }: DrawnWall) => height === LOW_WALL_HEIGHT

/** The shapes of all in a room that is on no wall it shares, by the name of their mesh. */
function* partShapes(
  room: RoomMap,
  /** The room with only what is on the walls that it shares with none. */
  apart: RoomMap,
  drawings: readonly Drawing[],
  plain: ReturnType<typeof wallPieces>["plain"],
  condition: RoomCondition,
  config: Config,
): Generator<undefined, Record<string, BufferGeometry[]>> {
  const { scenery } = room
  const deep = depthOf(room, config)
  /** What stands on the floor or is it, in a room where that is lower than its doors. */
  const lower = (shapes: BufferGeometry[]) =>
    deep === 0 ? shapes : shapes.map((shape) => shape.translate(0, -deep, 0))
  // In such a room the tall walls are built apart from those: see `buildRoom`.
  const standing = deep === 0 ? plain : plain.filter(isLowWall)
  const furniture: BufferGeometry[] = []
  // Which may walk off: see walkingWasher.ts.
  const pieces = [...piecesOf(room), ...scenery.standing].filter(
    ({ kind }) => kind !== "washer",
  )
  for (const { kind, ...piece } of pieces) {
    furniture.push(
      ...furnitureShapes(kind, areaOf(piece, config), condition.furniture),
    )
    yield
  }
  const ornaments = ornamentShapes(room)
  yield
  const hangings = hangingShapes(apart, room, condition.walls)
  yield
  const walls = lower(
    wallShapes(room, config, standing, plain, condition.walls),
  )
  yield
  const stairs = [...stairsShapes(room, config), ...descentShapes(room, config)]
  yield
  // What is in front comes first, so that little is drawn and then hidden.
  return {
    ...{ furniture, ornaments, hangings },
    doors: drawings.flatMap(({ fixed }) => fixed),
    walls,
    rugs: rugsOf(
      scenery.rugs.map((rug) => ({
        ...{ kind: rug.kind, area: areaOf(rug, config) },
      })),
    ).map((rug) =>
      condition.furniture === "worn" ? threadbare(rug, 0.18) : rug,
    ),
    stairs,
    floor: [
      ...lower(
        floorsOf(room).map((floor) =>
          floorShape(floor, config, condition.floor),
        ),
      ),
      ...sillShapes(room, config),
    ],
  }
}

/** Shows which boards are broken. Those that are `old` never were. */
const showBoards = (
  boards: Patchwork,
  old: readonly string[],
  states: GameState["boards"],
) => {
  const drawn = new Set([
    ...old,
    ...Object.keys(states).filter((id) => states[id] === "mended"),
  ])
  const mended = new Set([...drawn].map(mendedIdOf))
  boards.show((id) =>
    id.startsWith(mendedIdOf("")) ? mended.has(id) : !drawn.has(id),
  )
}
type Patchwork = ReturnType<typeof createPatchwork>

/**
 * A room as it stands at any time, in meshes named for what they show. Each
 * wall it shares with the room beyond a door has groups of its own, by the id
 * of the door: `side` with what is on it, `wall` with the wall as this room
 * has it, and `through` with the whole wall as this room cuts it, with a way
 * through. See `showDoors`. The glass of a door that shows the weather is of
 * `pane`, as that of windows is, and what hangs on its walls of `hung`.
 */
export function* buildingRoom(
  room: RoomMap,
  material: Material,
  config = CONFIG,
  shared: readonly SharedWall[] = [],
  pane: Material = material,
  condition: RoomCondition = GOOD,
  hung: Material = material,
  /** Can't be seen, but hides what is behind it: see `Surfaces`. */
  mask: Material = createMask(),
): Generator<undefined, BuiltRoom> {
  const drawings: Readonly<{ door: DoorPlace; drawing: Drawing }>[] = []
  for (const door of doorPlaces(room, config)) {
    drawings.push({ door, drawing: drawDoor(door) })
    yield
  }
  /** The doors in the wall that it shares by this one, or in those that it shares with none. */
  const drawingsOn = (wall?: string) =>
    drawings
      .filter(({ door }) =>
        wall === undefined
          ? !shared.some(({ id }) => id === door.id)
          : door.id === wall,
      )
      .map(({ drawing }) => drawing)
  const { apart, on } = partsByWall(room, shared, config)
  const walls = wallPieces(room, shared, config)
  const group = new Group()
  const addMesh = (to: Group, name: string, shape: BufferGeometry) => {
    const casts = !SHADOWLESS.includes(name)
    const own = name === "hangings" ? hung : material
    const mesh = readyMesh(shape, own, name, { casts, receives: true })
    to.add(mesh)
    return mesh
  }
  function* addParts(
    to: Group,
    pieces: Readonly<Record<string, BufferGeometry[]>>,
  ) {
    for (const [name, shapes] of Object.entries(pieces)) {
      if (shapes.length === 0) continue
      const isFlat = SHADOWLESS.includes(name)
      const shape = join(shapes)
      addMesh(to, name, isFlat ? facingCamera(shape) : shape)
      yield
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

  const { plain } = walls
  const deep = depthOf(room, config)
  /**
   * The tall walls of a room that lies lower than its doors, from the level of those up. They
   * would stand before the room that one looks down from.
   */
  const upper = new Group()
  const onFloor = deep > 0 ? new Group() : group
  if (deep > 0) {
    onFloor.position.y = -deep
    group.add(upper, onFloor)
    const tall = plain.filter((wall) => !isLowWall(wall))
    const foots = [...tall, ...Object.values(walls.thin).flat()]
    yield* addParts(upper, {
      walls: wallShapes(room, config, tall, plain, condition.walls),
    })
    yield* addParts(group, { walls: wallFoots(room, config, foots, deep) })
  }
  yield* addParts(
    group,
    yield* partShapes(room, apart, drawingsOn(), plain, condition, config),
  )
  const below = maskBelow(room, config, mask)
  if (below) group.add(below)
  const furniture = group.children.find(({ name }) => name === "furniture")
  const pieces = condition.floor === "worn" ? boardPieces(room, config) : []
  const boards = pieces.length > 0 ? createPatchwork(pieces) : null
  if (boards) addMesh(group, "boards", boards.shape)
  const old = (room.boards ?? [])
    .filter((board) => !isBroken(board))
    .map(({ id }) => id)
  // Whoever builds one without a game sees it as it is at first.
  if (boards) showBoards(boards, old, {})
  yield
  addWebs(group)
  yield

  const others = [...plain, ...Object.values(walls.thin).flat()]
  function* buildShared({ id }: SharedWall): Generator<undefined, SharedParts> {
    const named = (name: string) => {
      const part = new Group()
      part.name = `${name} ${id}`
      group.add(part)
      return part
    }
    const doorway = room.doors.find((door) => door.id === id)?.doorway
    const side = named("side")
    yield* addParts(side, {
      hangings: hangingShapes(on[id], room, condition.walls),
      doors: drawingsOn(id).flatMap(({ fixed }) => fixed),
      walls: wallFaceShapes(room, config, walls.thin[id], condition.walls),
    })
    addWebs(side, id)
    const wall = named("wall")
    yield* addParts(wall, {
      walls: wallBodies(room, config, walls.thin[id], others),
    })
    const through = named("through")
    through.visible = false
    yield* addParts(through, {
      walls: wallBodies(room, config, walls.thick[id], others),
      floor: doorway ? [thresholdShape(areaOf(doorway, config))] : [],
    })
    return { id, side, wall, through }
  }
  const sharedParts: SharedParts[] = []
  for (const each of shared) sharedParts.push(yield* buildShared(each))
  const sideOf = (id?: string) =>
    sharedParts.find((part) => part.id === id)?.side ?? group

  /** The leaf of a door on its hinge, if it turns: an arch has only the hinge. */
  const hangLeaf = (
    id: string | undefined,
    { frame, leaf }: Drawing,
    isThrough: boolean,
    isArch = false,
  ): HungLeaf[] => {
    // With what else is on its wall, if the room shares that
    const framed = frame && addMesh(sideOf(id), "frame", join(frame))
    if (id === undefined || !leaf) return []
    const pivot = new Group()
    pivot.name = `door ${id}`
    pivot.position.set(leaf.hinge.x, 0, leaf.hinge.z)
    const opening = leaf.opening && readyMesh(leaf.opening, material, "opening")
    if (opening) {
      opening.visible = false
      group.add(opening)
    }
    if (!isArch)
      pivot.add(readyMesh(join(leaf.shapes), material, "leaf", SHADED))
    if (leaf.glass) {
      const glass = join(leaf.glass)
      pivot.add(readyMesh(glass, pane, "panes", { receives: true }))
    }
    group.add(pivot)
    return [{ id, pivot, turn: leaf.turn, isThrough, opening, frame: framed }]
  }
  const leaves: HungLeaf[] = []
  for (const [index, { door, drawing }] of drawings.entries()) {
    leaves.push(
      ...hangLeaf(
        ...([door.id, drawing] as const),
        room.doors[index]?.doorway !== undefined,
        door.isArch,
      ),
    )
    yield
  }

  return {
    ...{ group, onFloor, furniture, sideOf },
    walls: [
      { part: apart, into: group },
      ...sharedParts.map(({ id, side }) => ({ part: on[id], into: side })),
    ],
    groupFor: (thing) =>
      sideOf(shared.find(({ areas }) => isOnShared(areas, thing, config))?.id),
    leafOf: (id) => leaves.find((leaf) => leaf.id === id)!.pivot,
    standingDoors: leaves.flatMap(({ id, pivot, turn, frame }) =>
      frame ? [{ id, pivot, turn, frame }] : [],
    ),
    showDoors(
      doors,
      sideOfDoor = () => "apart",
      openOf = (id) => (doors[id] === true ? 1 : 0),
    ) {
      setDoors(leaves, sharedParts, doors, sideOfDoor, openOf)
      upper.visible = !shared.some(({ id }) => sideOfDoor(id) === "beyond")
    },
    showDisrepair(state) {
      for (const each of cobwebs)
        each.show(
          (id) =>
            !Object.hasOwn(state.webs, id) || !("backAt" in state.webs[id]),
        )
      if (boards) showBoards(boards, old, state.boards)
    },
  }
}

/** Builds all of it now. */
export const buildRoom = (...what: Parameters<typeof buildingRoom>) =>
  atOnce(buildingRoom(...what))
