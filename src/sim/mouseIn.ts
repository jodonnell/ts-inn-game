import type { Config } from "./config"
import { isLoose, isUpForMouse } from "./mice"
import { randomBelow } from "@/src/shared/sim/random"
import { floorOf, reachedFrom, wayTo } from "./scurrying"
import type { GameState, Mouse } from "./state"
import { insideFrontDoor } from "./ways"
import { roomAt, type Place, type World } from "./world"

/* A mouse that comes in from the street, on some days: see laterEvents.ts. */

/** Where a mouse runs that comes in by the front door: as far into the lobby as it gets. */
const wayIn = (
  world: World,
  { doors }: GameState,
  from: Place,
  config: Config,
): readonly Place[] => {
  const floor = floorOf(world, config)
  const lobby = roomAt(world, world.desk)
  const ends = reachedFrom(
    ...([floor, doors, floor.cellAt(from), [], 0, Infinity] as const),
  ).filter(({ cell }) => floor.cells[cell].room === lobby)
  return wayTo(
    floor,
    ends.reduce((far, end) => (end.far > far.far ? end : far)),
  )
}

/**
 * The state with a mouse that comes in by the front door, beside any that is about: as that
 * of any room which has none, which changes nothing for who has it. Its guest has no second
 * scene: they mind it as others do.
 */
export const bringMouse = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const inside = insideFrontDoor(world)
  if (!inside) return state
  const isFree = (room: string) =>
    !isLoose(state.mice[room]) &&
    !state.guests.some(
      (guest) => guest.room === room && isUpForMouse(guest.doing),
    )
  const rooms = [state.mice, world.guestRooms].flatMap(Object.keys)
  const room = rooms.find(isFree)
  if (room === undefined) return state
  const back: Mouse = {
    ...{ place: inside, sits: 0, flees: true },
    // As good as by chance
    random: randomBelow(state.step, 2 ** 31).random,
    way: wayIn(world, state, inside, config),
  }
  return { ...state, mice: { ...state.mice, [room]: back } }
}
