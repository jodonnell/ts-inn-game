import { CONFIG, type Config } from "@/src/sim/config"
import type { Door, Floor, OnWall, Rect, RoomMap } from "@/src/sim/world"
import { areaOf, around, inset, overlap } from "./areas"
import { HIDDEN_PER_HEIGHT } from "./camera"
import { stretches, type Span } from "./layout"
import type { Area } from "./shapes"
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
export const DOOR = { width: 1.3, height: 1.65, frame: 0.14 }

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
  }>

const placeOfDoor = (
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

/** Every door that is drawn in a room. */
export const doorPlaces = (
  { doors, frontDoor }: RoomMap,
  config: Config,
): DoorPlace[] => [
  ...doors.map((door) => ({
    ...placeOfDoor(door, false, config),
    id: door.id,
  })),
  ...(frontDoor ? [placeOfDoor(frontDoor, true, config)] : []),
]

/** The glass of the two leaves of a front door: where it is, and how far out. */
export const frontPanes = ({ middle }: Pick<DoorPlace, "middle">) => {
  const leaf = DOOR.width / 2
  return [middle - leaf, middle].map((start) => ({
    ...{ from: start + 0.108, to: start + leaf - 0.108 },
    ...{ bottom: 0.72, top: 1.5, out: 0.036 },
  }))
}

/** The walls of a room as they are drawn, with how tall they stand. */
export const drawnWalls = (room: RoomMap, config = CONFIG) => {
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
    const isLow = areas.some((floor) => wouldHide(area, floor))
    const beside = areas.findIndex((floor) =>
      overlap(area, inset(floor, -WALL_THICKNESS)),
    )
    return {
      area,
      height: isLow ? LOW_WALL_HEIGHT : WALL_HEIGHT,
      kind: floors[beside].kind,
    }
  })
}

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

export const wallFaces = (room: RoomMap, config = CONFIG): WallFace[] => {
  const floors = room.floors.map((floor) => ({
    kind: floor.kind,
    area: areaOf(floor, config),
  }))
  const doors = doorPlaces(room, config)
  return drawnWalls(room, config).flatMap(({ area, height }) => {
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
