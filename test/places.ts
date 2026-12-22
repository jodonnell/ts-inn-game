import { isWithin } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import type { Place, Point, World } from "@/src/sim/world"

/**
 * A place in the inn, from where it is in a room: from the room's top left
 * corner, in units. So tests don't change when a room moves.
 */
export const inRoom = (
  room: string,
  { x, y }: Point,
  world: World = innWorld,
): Place => ({ x: world.rooms[room].x + x, y: world.rooms[room].y + y })

/** Whether a place is in the bed of a guest room, for `toSatisfy`. */
export const isInBedOf =
  (room: string, world: World = innWorld) =>
  (place: Place) =>
    world.rooms[room].fixtures.some(
      (fixture) => fixture.type === "bed" && isWithin(place, fixture),
    )
