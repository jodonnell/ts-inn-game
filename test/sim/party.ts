import { CONFIG } from "@/src/sim/config"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import type { Place, World } from "@/src/sim/world"
import { at, DAY, HOUR, NOBODY_COMES } from "./saturday"
import { asleepSince, onlyResting, outOfBed } from "./tired"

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
  const game = createGame(world, { seed, players })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => ({ ...guest, checksOut: 9, alarm: 9 * DAY, decided: 0 }))
    .map((guest) =>
      guest.room === SINGERS_ROOM
        ? outside(guest, world.wayOut!, now)
        : { ...onlyResting(guest), ...asleepSince(DAY) },
    )
  const leaks = Object.fromEntries(
    Object.keys(game.leaks).map((room) => [room, "fixed" as const]),
  )
  const quiet = { leaks, mud: [], report: null, ...NOBODY_COMES }
  return at({ ...game, guests, ...quiet }, now)
}

export const singerOf = ({ guests }: GameState): Guest =>
  guests.find(({ room }) => room === SINGERS_ROOM)!

/** The config with singing that always wakes, or never does. */
export const wakesBy = (percent: number) => ({
  ...CONFIG,
  singing: {
    ...CONFIG.singing,
    wakes: { loudly: percent, softly: percent },
  },
})
