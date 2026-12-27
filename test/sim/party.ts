import { CONFIG } from "@/src/sim/config"
import { type GameState, type Guest } from "@/src/sim/state"
import type { Place, World } from "@/src/sim/world"
import { at, DAY, HOUR, NOBODY_COMES, UP_ALL_NIGHT } from "./saturday"
import { asleepSince, onlyResting, outOfBed } from "./tired"
import { busyMorning } from "./busyMorning"

/*
 * A night on which everybody is asleep, but for one who comes home from a party.
 */

/** The room of who does: of those from the start, the furthest along the hallway. */
export const SINGERS_ROOM = "room-4"
/** The others whose doors they pass on their way there. */
export const PASSED = ["room-1", "room-2", "room-3"] as const

const outside = (guest: Guest, place: Place, now: number): Guest => {
  const { doing: _, ...up } = outOfBed(onlyResting(guest))
  void _
  return {
    ...{ ...up, purpose: "party", plan: "out", place, decided: 0 },
    busyUntil: now + 1,
    tired: { ...guest.tired, isFalling: false, at: now },
  }
}

/** 2 AM, a moment before they come home, with these players far from there. */
export const partyNight = (
  world: World,
  {
    seed = 1,
    players = ["ann", "bob"],
  }: Readonly<{ seed?: number; players?: readonly string[] }> = {},
): GameState => {
  const now = DAY + 2 * HOUR
  const game = busyMorning(world, { seed, players })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => ({ ...guest, checksOut: 9, alarm: 9 * DAY, decided: 0 }))
    .map((guest) =>
      guest.room === SINGERS_ROOM
        ? outside(guest, world.wayOut!, now)
        : { ...onlyResting(guest), ...asleepSince(DAY) },
    )
  const mice = Object.fromEntries(
    Object.keys(game.mice).map((room) => [room, "gone" as const]),
  )
  const quiet = { mice, mud: [], ...NOBODY_COMES }
  return at({ ...game, guests, ...quiet }, now)
}

export const singerOf = ({ guests }: GameState): Guest =>
  guests.find(({ room }) => room === SINGERS_ROOM)!

/** The config with singing that always wakes, or never does. */
export const wakesBy = (percent: number) => ({
  ...UP_ALL_NIGHT,
  singing: {
    ...CONFIG.singing,
    wakes: { loudly: percent, softly: percent },
  },
})
