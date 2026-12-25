import { stepsIn, MINUTES_PER_DAY } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import type { World } from "./world"

/*
 * A game that begins on the morning of a later day, a moment before a taxi comes for a
 * guest who will have vanished: see vanished.ts. It is for trying that out, in the dev
 * build and in tests, without playing the days before.
 */

/** How many minutes it begins before the taxi comes. */
// 13 seconds
const BEFORE = 20

export const taxiDay = (
  world: World,
  { seed, players }: Readonly<{ seed: number; players: readonly string[] }>,
): GameState => {
  const { troubles, startMinute, arrivals, checkOut } = CONFIG
  const day = troubles.fromDay
  const taxiAt = day * MINUTES_PER_DAY + troubles.vanished.comes.from
  const now = taxiAt - BEFORE
  const game = createGame(world, { seed, players })
  const here = game.guests.filter(({ wasHere }) => wasHere)
  const isAlone = ({ room }: Guest) =>
    here.filter((guest) => guest.room === room).length === 1
  const leaves = here.find(isAlone) ?? here[0]
  /** All are asleep, and only one of them checks out today. */
  const guests = here.map((guest): Guest => {
    const { restedAt } = CONFIG.tiredness
    const checksOut = guest === leaves ? day : day + 2
    return {
      ...{ ...guest, checksOut, doing: "sleeping", abed: true },
      alarm: checksOut * MINUTES_PER_DAY + checkOut.from,
      // For two hours more
      tired: {
        ...{ ...guest.tired, isFalling: true, at: now },
        level: restedAt + 120 * guest.tired.falls,
      },
      restless: { ...guest.restless, level: 0, at: now },
      ...(guest.craving && { craving: { ...guest.craving, at: now } }),
    }
  })
  return {
    ...{ ...game, guests },
    step: game.playFrom! + stepsIn(now - startMinute, CONFIG),
    // What the first day has to tell is over.
    ...{ goose: "gone", pileUp: 0 },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    arrivals: { day, came: arrivals.onFirst, due: [] },
    troubles: { ...game.troubles, day, taxiAt },
  }
}
