import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { emptyInn } from "./sallysDay"
import { DAY as LONG, HOUR } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { busyMorning } from "./busyMorning"

/*
 * One guest on their way through the lobby on a quiet day, for tests of what they come by.
 */

export const DAY = 1
const NOON = DAY * LONG + 12 * HOUR
/** At the far end of the hallway */
const ROOM = "room-5"

/** At noon, with a guest in the lobby on their way back to their room. */
export const passing = (
  change: Partial<Guest> = {},
  more: Partial<GameState> = {},
): GameState => {
  const start = emptyInn(DAY, 12 * HOUR)
  const {
    doing: _,
    craving: __,
    ...sleeper
  } = busyMorning(world, {
    ...{ seed: 1, players: [] },
  }).guests.find(({ wasHere }) => wasHere)!
  void [_, __]
  const guest: Guest = {
    ...{ ...outOfBed(onlyResting(sleeper)), id: "pat", plan: "comeBack" },
    room: ROOM,
    ...{ cameOn: 0, checksOut: 3, decided: DAY, walked: true },
    ...{ ...awakeSince(NOON), restless: { ...atEase.restless, at: NOON } },
    place: world.rooms.lobby.markers["hallway-door"],
    ...change,
  }
  return {
    ...{ ...start, guests: [guest] },
    maid: { ...start.maid, day: DAY },
    keys: { ...start.keys, [ROOM]: { kind: "guest", id: "pat" } },
    players: [
      { id: "ann", place: world.guestRooms["room-1"].guestDestination },
    ],
    phone: { ...start.phone, day: DAY, calls: [] },
    ...more,
  }
}
