import {
  findRoom,
  middleOf,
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

/** The same step of a staircase in the room at its other end. */
export const stepBeyond = ({ apart }: Stairs, place: Place): Place => ({
  ...place,
  x: place.x + apart.x,
  y: place.y + apart.y,
})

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
