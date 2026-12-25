import type { Config } from "./config"
import type { GameState } from "./state"
import {
  findRoom,
  isOverlapping,
  middleOf,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * Where the washer belongs, and what others ask about it while it walks: see
 * walkingWasher.ts.
 */

/** The id of the job that it is, whether for its plug or its cord. */
export const WASHER = "washer"

type Around = Pick<GameState, "walker">

/**
 * What there is to do at the washer: pull its plug, while somebody has hold of it, and
 * then take it by the cord, unless somebody has.
 */
export const washerJobOf = ({ walker }: Around): "plug" | "cord" | undefined =>
  walker?.does === "held"
    ? "plug"
    : walker?.does === "off" && walker.by === undefined
      ? "cord"
      : undefined

/** The room that the washer belongs in, if there is one. */
export const closetOf = ({ rooms }: World): string | undefined =>
  Object.keys(rooms).find((name) =>
    rooms[name].furniture.some(({ kind }) => kind === "washer"),
  )

/** The door of that room, and the room behind it, which it walks about in. */
export const wayOutOf = (world: World) => {
  const closet = closetOf(world)
  return closet === undefined ? undefined : world.rooms[closet].doors[0]
}
export const hallwayOf = (world: World): string | undefined =>
  wayOutOf(world)?.to.room

/** The middle of where it belongs. */
export const spotOfWasher = (world: World): Place | undefined => {
  const closet = closetOf(world)
  const piece =
    closet !== undefined &&
    world.rooms[closet].furniture.find(({ kind }) => kind === "washer")
  return piece ? middleOf(piece) : undefined
}

/** Whether a place is in one of the two rooms that it gets to. */
export const isWhereWasherGoes = (world: World, place: Place): boolean => {
  const room = findRoom(world, place)
  return (
    room !== undefined &&
    (room === closetOf(world) || room === hallwayOf(world))
  )
}

/** How much of the floor it takes up at a place. */
export const areaOfWasher = (
  { x, y }: Place,
  { washer, unitsPerTile }: Config,
): Rect => {
  const half = Math.round(washer.half * unitsPerTile)
  return { x: x - half, y: y - half, width: 2 * half, height: 2 * half }
}

/** Whether it fits in the hallway at a place, clear of walls and furniture. */
export const fits = (world: World, place: Place, config: Config): boolean => {
  const { floors, walls, furniture } = world.rooms[hallwayOf(world)!]
  const area = areaOfWasher(place, config)
  const isOnFloor = floors.some(
    ({ x, y, width, height }) =>
      area.x >= x &&
      area.y >= y &&
      area.x + area.width <= x + width &&
      area.y + area.height <= y + height,
  )
  return (
    isOnFloor &&
    ![...walls, ...furniture].some((each) => isOverlapping(area, each))
  )
}
