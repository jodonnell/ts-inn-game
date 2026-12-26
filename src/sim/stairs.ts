import { CONFIG } from "./config"
import {
  distance,
  findRoom,
  middleOf,
  type Descent,
  type Place,
  type Rect,
  type Stairs,
  type World,
} from "./world"

/*
 * Stairs from one floor to the next. Each floor has a stretch of the map of its own, so a
 * staircase is on the map twice: in the room that it goes up from, and in the one that it
 * comes up in. Both are the same steps, so far `apart`, which go up to the left. The lower
 * half of them is walked in the lower room, and the upper half in the upper one: whoever
 * gets past the middle goes on at the same step in the other room.
 */

/** Where the lower half of a staircase begins, seen from its room. */
const middleX = ({ steps }: Stairs) => middleOf(steps).x

/** Whether somebody on these stairs is on the half that is walked in the other room. */
const isPastMiddle = (stairs: Stairs, { x }: Place) =>
  stairs.leads === "up" ? x < middleX(stairs) : x >= middleX(stairs)

export const isOnSteps = ({ x, y }: Place, { steps }: { steps: Rect }) =>
  x >= steps.x &&
  x <= steps.x + steps.width &&
  y >= steps.y &&
  y <= steps.y + steps.height

/** The stairs that a place is on, if any. */
export const stairsAt = (world: World, place: Place): Stairs | undefined => {
  const room = findRoom(world, place)
  if (room === undefined) return undefined
  return world.rooms[room].stairs?.find((each) => isOnSteps(place, each))
}

/** The steps down within its room that a place is on, if any. */
export const descentAt = (world: World, place: Place): Descent | undefined => {
  const room = findRoom(world, place)
  const descent = room === undefined ? undefined : world.rooms[room].descent
  return descent && isOnSteps(place, descent) ? descent : undefined
}

/** Whether an inn has more than one floor. */
export const hasStairs = ({ rooms }: Pick<World, "rooms">): boolean => {
  const known = tall.get(rooms)
  if (known !== undefined) return known
  const isTall = Object.values(rooms).some(({ stairs }) => stairs !== undefined)
  tall.set(rooms, isTall)
  return isTall
}
const tall = new WeakMap<World["rooms"], boolean>()

/** The same step of a staircase in the room at its other end. */
export const stepBeyond = ({ apart }: Stairs, place: Place): Place => ({
  ...place,
  x: place.x + apart.x,
  y: place.y + apart.y,
})

/**
 * How far down the map a floor reaches at the very most, in units. Floors are further apart
 * than that, so what is further off than this is on another one.
 */
const DEEPEST = 40 * CONFIG.unitsPerTile

/** Whether the way from one place to the next only leads on over the middle of stairs. */
export const isOverStairs = (from: Place, to: Place): boolean =>
  Math.abs(to.y - from.y) > DEEPEST

/**
 * A place as it is from another: on the same floor, if the stairs between them lead there, for
 * who follows somebody over them.
 */
export const seenFrom = <T extends Place>(
  world: World,
  from: Place,
  place: T,
): T | Place => {
  if (!isOverStairs(from, place)) return place
  const [room, there] = [findRoom(world, from), findRoom(world, place)]
  const stairs = room === undefined ? [] : (world.rooms[room].stairs ?? [])
  const between = stairs.find(({ to }) => to === there)
  return between
    ? { x: place.x - between.apart.x, y: place.y - between.apart.y }
    : place
}

/** How far it is from one place to another, also from one half of stairs to the other. */
export const farApart = (world: World, from: Place, to: Place): number =>
  distance(from, seenFrom(world, from, to))

/** Where somebody is who has walked to a place: on the other floor, past the middle of stairs. */
export const acrossStairs = (world: World, place: Place): Place => {
  const stairs = stairsAt(world, place)
  return stairs && isPastMiddle(stairs, place)
    ? stepBeyond(stairs, place)
    : place
}

/** The last place on stairs that is in this room, and the next one, in the other. */
export const passageOnStairs = (stairs: Stairs) => {
  const { x, y } = middleOf(stairs.steps)
  const next = { isNextStep: true as const }
  return stairs.leads === "up"
    ? { ...next, at: { x, y }, beyond: stepBeyond(stairs, { x: x - 1, y }) }
    : { ...next, at: { x: x - 1, y }, beyond: stepBeyond(stairs, { x, y }) }
}
