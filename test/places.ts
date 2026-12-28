import { isWithin } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import {
  middleOf,
  type Door,
  type Place,
  type Point,
  type World,
} from "@/src/sim/world"

/**
 * A place in the inn, from where it is in a room: from the room's top left
 * corner, in units. So tests don't change when a room moves.
 */
export const inRoom = (
  room: string,
  { x, y }: Point,
  world: World = innWorld,
): Place => ({ x: world.rooms[room].x + x, y: world.rooms[room].y + y })

/** The place this share of the way from one to another. */
export const partWay = (from: Point, to: Point, share: number): Place => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

/** Straight in front of a door, in its room, so far from the door's edge. */
export const inFrontOf = (door: Door, distance: number): Place => {
  const { x, y } = middleOf(door)
  switch (door.facing ?? "south") {
    case "south":
      return { x, y: door.y + door.height + distance }
    case "north":
      return { x, y: door.y - distance }
    case "east":
      return { x: door.x + door.width + distance, y }
    case "west":
      return { x: door.x - distance, y }
  }
}

/** Whether a place is in the bed of a guest room, for `toSatisfy`. */
export const isInBedOf =
  (room: string, world: World = innWorld) =>
  (place: Place) =>
    world.rooms[room].fixtures.some(
      (fixture) => fixture.type === "bed" && isWithin(place, fixture),
    )
