import { CONFIG, type Config } from "@/src/sim/config"
import type { Door, Floor, OnWall, Rect, RoomMap, World } from "@/src/sim/world"
import { areaOf, around, inset, overlap, withoutAll } from "./areas"
import { HIDDEN_PER_HEIGHT } from "@/src/shared/render/camera"
import { stretches, type Span } from "./layout"
import type { Area, Corner } from "@/src/shared/render/shapes"
import { WALL_HEIGHT, WALL_THICKNESS } from "./view"

/*
 * The walls of a room: which parts of them are drawn, and how tall.
 */

/** How tall the walls are that would otherwise hide the floor behind them. */
export const LOW_WALL_HEIGHT = 0.5

/**
 * Whether a wall of full height would hide some of a floor. What it hides is
 * the floor it would cover if it slid away from the camera, to the north-west.
 */
const wouldHide = (wall: Area, floor: Area) => {
  // It is over the floor while it has slid further than `from` but not `to`.
  const from = Math.max(
    0,
    wall.x - floor.x - floor.width,
    wall.z - floor.z - floor.depth,
  )
  const to = Math.min(
    WALL_HEIGHT * HIDDEN_PER_HEIGHT,
    wall.x + wall.width - floor.x,
    wall.z + wall.depth - floor.z,
  )
  return from < to
}

/**
 * The part of each wall that is drawn, if any: the map has walls as thick as it
 * likes, but only the edge around the floors matters. No two overlap, as faces
 * at the same spot would flicker.
 */
const drawnParts = (walls: readonly Area[], floors: readonly Area[]) => {
  const edges = floors.map((floor) => inset(floor, -WALL_THICKNESS))
  const alongFloors = (wall: Area) => {
    const beside = edges.flatMap((edge) => overlap(wall, edge) ?? [])
    return beside.length > 0 ? around(beside) : null
  }
  const parts = walls.map(alongFloors)
  // Then longer at both ends, to fill the corners: the thickest wall there does.
  // Not where another wall or a doorway already is.
  const thickness = (index: number) => {
    const part = parts[index]
    return part ? Math.min(part.width, part.depth) : 0
  }
  const thickestFirst = [...walls.keys()].sort(
    (a, b) => thickness(b) - thickness(a),
  )
  thickestFirst.forEach((index) => {
    const isLong = walls[index].width >= walls[index].depth
    for (const by of [-WALL_THICKNESS, WALL_THICKNESS]) {
      const part = parts[index]
      if (!part) return
      const moved = isLong
        ? { ...part, x: part.x + by }
        : { ...part, z: part.z + by }
      const isFree = [...floors, ...parts].every(
        (other) => !other || other === part || !overlap(moved, other),
      )
      if (isFree) parts[index] = alongFloors(around([part, moved]))
    }
  })
  return parts
}

/** Around a door, how wide its frame is to each side, and over it. */
export const DOOR = {
  ...{ width: 1.3, height: 1.65, frame: 0.18 },
  /** Its sides are straight up to here, and then it is an arch. */
  spring: 1.1,
}

/**
 * The arch of a door this much larger than it is, from its left end to its right
 * one: so far to the side from its middle, and up.
 */
export const archOf = (by = 0, byTop = by): Corner[] => {
  const bends = 18
  const { width, height, spring } = DOOR
  return Array.from({ length: bends + 1 }, (_, i): Corner => {
    const turn = Math.PI * (1 - i / bends)
    return [
      (width / 2 + by) * Math.cos(turn),
      spring + (height - spring + byTop) * Math.sin(turn),
    ]
  })
}

/** Where a door is with its frame. */
export type DoorPlace = Span &
  Readonly<{
    facing: NonNullable<Door["facing"]>
    /** Its z if it faces south, and its x otherwise. */
    wall: number
    middle: number
    /** It leads outside. */
    isFront: boolean
    /** Of a door to another room. */
    id?: string
    /** It is only an arch, with no leaf in it. */
    isArch?: true
  }>

/** Where one is drawn that is here in a wall. */
export const placeOfDoor = (
  door: Rect & Pick<Door, "facing">,
  isFront: boolean,
  config: Config,
): DoorPlace => {
  const { x, z, width, depth } = areaOf(door, config)
  const { facing = "south" } = door
  const isAlongX = facing === "south" || facing === "north"
  const middle = isAlongX ? x + width / 2 : z + depth / 2
  const half = DOOR.width / 2 + DOOR.frame
  const walls = { south: z, east: x, west: x + width, north: z + depth }
  return {
    ...{ facing, middle, from: middle - half, to: middle + half },
    wall: walls[facing],
    isFront,
  }
}

/** Every door that is drawn in a room, in their order. */
export const doorPlaces = (
  { doors, frontDoor }: RoomMap,
  config: Config,
): DoorPlace[] =>
  doors.map((door) => {
    const isFront =
      frontDoor !== undefined &&
      door.x === frontDoor.x &&
      door.y === frontDoor.y
    const { id, isArch } = door
    return {
      ...placeOfDoor(door, isFront, config),
      ...(isArch ? { id, isArch } : { id }),
    }
  })

/**
 * The glass of the front door, to both sides of the bar down its middle: where
 * it is on its leaf, shut, and how far out.
 */
export const frontPanes = ({ middle }: Pick<DoorPlace, "middle">) => {
  const half = DOOR.width / 2
  return [
    { from: middle - half + 0.16, to: middle - 0.0175 },
    { from: middle + 0.0175, to: middle + half - 0.16 },
  ].map((span) => ({ ...span, bottom: 0.72, top: 1.44, out: 0.036 }))
}

/** A part of a wall as it is drawn, and how tall it stands. */
export type DrawnWall = Readonly<{
  area: Area
  height: number
  /** Of the floor beside it. */
  kind: Floor["kind"]
  /** Where it starts, if it isn't the floor: over a doorway. */
  bottom?: number
}>

/** The walls of a room as they are drawn, with how tall they stand. */
export const drawnWalls = (room: RoomMap, config = CONFIG): DrawnWall[] => {
  const { walls, floors } = room
  const areas = floors.map((floor) => areaOf(floor, config))
  /**
   * One sees the back of a wall on the right or at the front, so a door there
   * is an opening.
   */
  const places = doorPlaces(room, config)
  const openingsIn = (facing: DoorPlace["facing"]) =>
    places.filter((place) => place.facing === facing)
  const [onRight, inFront] = [openingsIn("west"), openingsIn("north")]
  const withoutOpenings = (area: Area): Area[] => {
    const right = onRight.filter(({ wall }) => wall === area.x)
    if (right.length > 0) {
      return stretches({ from: area.z, to: area.z + area.depth }, right).map(
        ({ from, to }) => ({ ...area, z: from, depth: to - from }),
      )
    }
    const front = inFront.filter(({ wall }) => wall === area.z)
    if (front.length === 0) return [area]
    return stretches({ from: area.x, to: area.x + area.width }, front).map(
      ({ from, to }) => ({ ...area, x: from, width: to - from }),
    )
  }
  const parts = drawnParts(
    walls.map((wall) => areaOf(wall, config)),
    areas,
  )
  const shown = parts.flatMap((area) => (area ? withoutOpenings(area) : []))
  return shown.map((area) => {
    const beside = areas.findIndex((floor) =>
      overlap(area, inset(floor, -WALL_THICKNESS)),
    )
    const { kind } = floors[beside]
    const isLow =
      isOutside(kind) || areas.some((floor) => wouldHide(area, floor))
    return { area, height: isLow ? LOW_WALL_HEIGHT : WALL_HEIGHT, kind }
  })
}

/** Out of doors, where walls are only low ones, and it rains. */
export const isOutside = (kind: Floor["kind"]) => kind === "street"

/** Along each wall, over its panels or tiles, and under every window. */
export const RAIL = { bottom: 0.6, height: 0.08 }

/** A side of a wall that one sees: the south or the east one, in a room. */
export type WallFace = Span &
  Readonly<{
    facing: OnWall["facing"]
    /** Where it is: its z if it faces south, its x if it faces east. */
    wall: number
    height: number
    /** Of the floor in front of it. */
    kind: Floor["kind"]
    /** Where doors are with their frames. */
    doors: readonly Span[]
  }>

const CLEARANCE = 0.05

export const wallFaces = (
  room: RoomMap,
  config = CONFIG,
  walls: readonly DrawnWall[] = drawnWalls(room, config),
): WallFace[] => {
  const floors = room.floors.map((floor) => ({
    kind: floor.kind,
    area: areaOf(floor, config),
  }))
  const doors = doorPlaces(room, config)
  return walls.flatMap(({ area, height, bottom }) => {
    // Over a doorway, the wall around it has the face.
    if (bottom !== undefined) return []
    const { x, z, width, depth } = area
    /** The strip of floor right in front of each side. */
    const sides = [
      {
        ...({ facing: "south", wall: z + depth } as const),
        ...{ from: x, to: x + width },
        front: { x, z: z + depth, width, depth: 0.01 },
      },
      {
        ...({ facing: "east", wall: x + width } as const),
        ...{ from: z, to: z + depth },
        front: { x: x + width, z, width: 0.01, depth },
      },
    ]
    return sides.flatMap(({ front, ...side }) => {
      const floor = floors.find((each) => overlap(front, each.area))
      if (!floor) return []
      const end =
        side.facing === "south"
          ? floor.area.x + floor.area.width
          : floor.area.z + floor.area.depth
      const inside = doors
        .filter(({ facing }) => facing === side.facing)
        .filter(({ wall }) => wall === side.wall)
        .filter(({ from, to }) => from < side.to && to > side.from)
      return {
        ...{ ...side, height, kind: floor.kind },
        // Past the floor it goes into a low wall, and not out of it again.
        to: side.to > end ? side.to - CLEARANCE : side.to,
        doors: inside.map(({ from, to }) => ({ from, to })),
      }
    })
  })
}

/**
 * The wall of a room that is also the wall of the room beyond a door of it: the
 * tiles they share, in tiles. Doors that don't meet another have none.
 */
export type SharedWall = Readonly<{ id: string; areas: readonly Area[] }>

export const sharedWalls = (
  { rooms }: Pick<World, "rooms">,
  map: string,
  config = CONFIG,
): SharedWall[] =>
  rooms[map].doors.flatMap(({ id, doorway, to }) => {
    if (!doorway) return []
    const gap = areaOf(doorway, config)
    const wallOf = (room: RoomMap) =>
      room.walls
        .map((wall) => areaOf(wall, config))
        .find((wall) => overlap(wall, gap))
    const [own, beyond] = [rooms[map], rooms[to.room]].map(wallOf)
    const shared = own && beyond && overlap(own, beyond)
    return shared ? [{ id, areas: [shared] }] : []
  })

/**
 * The walls of a room in pieces: those apart from every wall it shares, and
 * those on each, by the id of its door. `thin` is what the room has there of
 * its own; `thick` is the whole wall, through to the room beyond, for when that
 * is drawn too and one is in this room. It is cut as this room's wall is there,
 * with an opening for the door.
 */
export const wallPieces = (
  room: RoomMap,
  shared: readonly SharedWall[],
  config = CONFIG,
) => {
  const parts = drawnWalls(room, config)
  const cuts = shared.flatMap(({ areas }) => areas)
  const plain = parts.flatMap((part) =>
    withoutAll([part.area], cuts).map((area) => ({ ...part, area })),
  )
  const floors = room.floors.map((floor) => ({
    kind: floor.kind,
    area: areaOf(floor, config),
  }))
  const places = doorPlaces(room, config)
  const thin: Record<string, DrawnWall[]> = {}
  const thick: Record<string, DrawnWall[]> = {}
  for (const { id, areas } of shared) {
    thin[id] = parts.flatMap((part) =>
      areas.flatMap((area) => {
        const piece = overlap(part.area, area)
        return piece ? [{ ...part, area: piece }] : []
      }),
    )
    const door = places.find((place) => place.id === id)
    thick[id] = areas.flatMap((area) => {
      const { kind } =
        floors.find((floor) =>
          overlap(area, inset(floor.area, -WALL_THICKNESS)),
        ) ?? floors[0]
      const isLow =
        isOutside(kind) || floors.some((floor) => wouldHide(area, floor.area))
      const height = isLow ? LOW_WALL_HEIGHT : WALL_HEIGHT
      const wall = { area, height, kind }
      return door ? throughDoor(wall, door) : [wall]
    })
  }
  return { plain, thin, thick }
}

/**
 * A whole wall with a doorway through it: as wide as the door with its frame in
 * a low wall, and as the door under a lintel in a tall one.
 */
const throughDoor = (wall: DrawnWall, door: DoorPlace): DrawnWall[] => {
  const { area, height } = wall
  const isAlongX = door.facing === "south" || door.facing === "north"
  const isLow = height === LOW_WALL_HEIGHT
  const half = isLow ? DOOR.width / 2 + DOOR.frame : DOOR.width / 2
  const span = { from: door.middle - half, to: door.middle + half }
  const along = (from: number, to: number): Area =>
    isAlongX
      ? { ...area, x: from, width: to - from }
      : { ...area, z: from, depth: to - from }
  const [start, end] = isAlongX
    ? [area.x, area.x + area.width]
    : [area.z, area.z + area.depth]
  const sides = [along(start, span.from), along(span.to, end)]
    .filter(({ width, depth }) => width > 0 && depth > 0)
    .map((side) => ({ ...wall, area: side }))
  if (isLow) return sides
  return [
    ...sides,
    { ...wall, area: along(span.from, span.to), bottom: DOOR.height },
  ]
}

/** Whether something on a wall of a room hangs on one of these. */
export const isOnShared = (
  areas: readonly Area[],
  {
    x,
    y,
    facing,
  }: Readonly<{ x: number; y: number; facing: OnWall["facing"] }>,
  { unitsPerTile } = CONFIG,
) => {
  // Just inside the wall it hangs on
  const at = {
    x: x / unitsPerTile - (facing === "east" ? 0.01 : 0),
    z: y / unitsPerTile - (facing === "south" ? 0.01 : 0),
    width: 0.001,
    depth: 0.001,
  }
  return areas.some((area) => overlap(area, at))
}
