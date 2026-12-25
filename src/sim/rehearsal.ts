import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import type { Craving } from "./meters"
import { createGame, type GameState, type Guest } from "./state"
import { hallwayOf } from "./washer"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=washer` in the address, never in the game as players have it.
 */

/** How many minutes before it a game begins. */
// 5 seconds
const AHEAD = 8

const SEED = 2

/** Somebody who was here from the start, as if they had only come so many days later. */
const cameLaterBy =
  (days: number) =>
  (guest: Guest): Guest => {
    const minutes = days * MINUTES_PER_DAY
    const later = <T extends Craving>(meter: T): T => ({
      ...meter,
      at: meter.at + minutes,
    })
    const { alarm, craving } = guest
    return {
      ...guest,
      cameOn: guest.cameOn + days,
      // Not on this very morning
      checksOut: guest.checksOut + days + 1,
      ...(alarm !== undefined && { alarm: alarm + minutes + MINUTES_PER_DAY }),
      ...{ tired: later(guest.tired), restless: later(guest.restless) },
      ...(craving && { craving: later(craving) }),
    }
  }

/** The first later day, early, with all who were here from the start still in bed. */
const rehearseWasher = (
  world: World,
  players: readonly string[],
): GameState => {
  const game = createGame(world, { seed: SEED, players })
  const { fromDay, washer } = CONFIG.troubles
  const washerAt = fromDay * MINUTES_PER_DAY + washer.sets.from
  const playFrom = 0
  const step = stepsIn(washerAt - AHEAD - CONFIG.startMinute, CONFIG)
  const [place] = Object.values(world.rooms[hallwayOf(world)!].markers)
  return {
    ...{ ...game, step, playFrom, mud: [] },
    players: game.players.map((player) => ({ ...player, place })),
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map(cameLaterBy(fromDay)),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    arrivals: { day: fromDay, came: CONFIG.arrivals.onFirst, due: [] },
    troubles: { ...game.troubles, day: fromDay, washerAt },
  }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseWasher>> = {
  washer: rehearseWasher,
}

/** A game just before a trouble of this name, if there is one. */
export const rehearsalOf = (
  world: World,
  trouble: string,
  players: readonly string[],
): GameState | undefined =>
  Object.hasOwn(REHEARSALS, trouble)
    ? REHEARSALS[trouble](world, players)
    : undefined
