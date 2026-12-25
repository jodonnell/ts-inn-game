import { wayToBed } from "./beds"
import { MINUTES_PER_DAY, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * The day on which the Ostranders come, as it is for tests and for trying it out: see
 * laterEvents.ts and ostranders.ts.
 */

/** When the first of the two is due, in minutes after midnight. */
const ONE_COMES = 10 * 60 + 40

/** The room of the one guest who is there, who could be woken. */
const TAKEN = "room-2"

/** Somebody who has been there for a while, up and reading in bed. */
const stayingOn = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Guest => {
  const now = timeOf(state, config)
  const day = todayOf(state, config)
  const { abed: _, hungover: __, alarm: ___, worksHere: ____, ...rest } = guest
  void [_, __, ___, ____]
  const spot = world.guestRooms[TAKEN].guestDestination
  const bed = wayToBed(world, state.doors, TAKEN, spot, config)
  const checksOut = day + 2
  return {
    ...{ ...rest, purpose: "rest", plan: "stay", doing: "reading" },
    ...{ room: TAKEN, place: bed?.down ?? spot },
    ...{ decided: day, checksOut, alarm: checksOut * MINUTES_PER_DAY + 7 * 60 },
    tired: { ...guest.tired, level: 20_000, at: now, isFalling: false },
    restless: { ...guest.restless, level: 0, at: now },
  }
}

/**
 * The morning of that day with one guest in the inn, all else made up, and the two due
 * shortly after 10:30 AM.
 */
export const readyForOstranders = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const day = todayOf(state, config)
  const one = day * MINUTES_PER_DAY + ONE_COMES
  const guest = state.guests.find(({ room }) => room === TAKEN)
  const guests = guest ? [stayingOn(world, state, guest, config)] : []
  return {
    ...{ ...state, guests },
    keys: Object.fromEntries(
      Object.keys(state.keys).map((room) => [
        room,
        guest && room === TAKEN ? { kind: "guest", id: guest.id } : "rack",
      ]),
    ),
    fixtures: Object.fromEntries(
      Object.entries(state.fixtures).map(([id, fixture]) => [
        id,
        id === world.coffee?.machine ? fixture : { done: true, work: 0 },
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    arrivals: {
      ...{ day, came: 0 },
      due: [one, one + config.arrivals.later.apart],
    },
  }
}
