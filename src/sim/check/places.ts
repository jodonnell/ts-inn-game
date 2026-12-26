import { DIALOGUE, type LineId } from "../dialogue"
import type { Person, Guest, Maid, Shift, Want } from "../state"
import { findRoom, type Place, type World } from "../world"
import {
  recordOf,
  listOf,
  isWhole,
  where,
  keyOf,
  isBoolean,
  isId,
  isStep,
  isMinute,
} from "@/src/shared/sim/is"

type Said = NonNullable<NonNullable<Maid["here"]>["says"]>

/*
 * What is checked of more than one part of a state.
 */

/** Whether places, ways and rooms are those of an inn. */
export const placesIn = (world: World) => {
  const isGuestRoom = keyOf(world.guestRooms)
  /** People, and the middle of mud, are in a room. */
  const isInRoom = (place: Place) => findRoom(world, place) !== undefined
  const isPlace = where(recordOf<Place>({ x: isWhole, y: isWhole }), isInRoom)

  const isWay = where(listOf(isPlace), (way) => way.length > 0)
  const isThrough = where(
    recordOf<NonNullable<Guest["through"]>>({
      from: keyOf(world.rooms),
      to: keyOf(world.rooms),
      shut: isBoolean,
    }),
    // Through a door there is
    ({ from, to }) =>
      world.rooms[from].doors.some((door) => door.to.room === to),
  )
  return { isInRoom, isPlace, isWay, isThrough, isGuestRoom }
}

export const isShift = recordOf<Shift>({
  from: isMinute,
  until: isMinute,
})

/** A line, and since when it is said. */
export const SAID = { line: keyOf<LineId>(DIALOGUE), since: isStep }
export const isSaid = recordOf<Said>(SAID)

/** Who has a key, or is after somebody. */
export const isPerson = recordOf<Person>({
  kind: keyOf({ player: 0, guest: 0 }),
  id: isId,
})

/** What a guest can ask for. */
export const isWant = keyOf<Want>({
  ...{ towel: 0, toilet: 0, coffee: 0 },
  ...{ bin: 0, cobweb: 0, sheets: 0 },
})
