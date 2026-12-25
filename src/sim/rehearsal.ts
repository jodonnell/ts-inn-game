import { MINUTES_PER_DAY, timeOf } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=roof-leaks` in the address, never in the game as players have it.
 */

type Rehearse = (world: World, players: readonly string[]) => GameState

const SEED = 2

/** Somebody who was asleep as the game began, and now is so many days later. */
const daysLater = (guest: Guest, days: number): Guest => {
  const { checksOut, alarm, tired, restless, craving } = guest
  const later = days * MINUTES_PER_DAY
  const shifted = <T extends Readonly<{ at: number }>>(meter: T): T => ({
    ...meter,
    at: meter.at + later,
  })
  return {
    ...guest,
    checksOut: checksOut + days,
    ...(alarm !== undefined && { alarm: alarm + later }),
    ...{ tired: shifted(tired), restless: shifted(restless) },
    ...(craving && { craving: shifted(craving) }),
  }
}

/**
 * The first morning on which something can go wrong by chance, as the first of the game
 * was: with the same guests asleep, but nobody new, and all of the first day long over.
 */
const laterMorning: Rehearse = (world, players) => {
  const { fromDay } = CONFIG.troubles
  const game = createGame(world, { seed: SEED, players })
  const fed = game.fire.fed + fromDay * MINUTES_PER_DAY
  return {
    ...{ ...game, step: fromDay * CONFIG.stepsPerDay, mud: [] },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => daysLater(guest, fromDay)),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    ...{ goose: "gone", pileUp: 0, fire: { fed, work: 0 } },
    ...{ paidUp: fromDay - 1 },
  }
}

/** At what time of the day it is, and for how long it has rained by then. */
const LEAKS = { from: 9.5 * 60, rained: 40, lasts: 7 * 60 }

const rehearseRoofLeaks: Rehearse = (world, players) => {
  const day = CONFIG.troubles.fromDay
  const from = day * MINUTES_PER_DAY + LEAKS.from
  let state = laterMorning(world, players)
  while (timeOf(state, CONFIG) < from) state = tick(world, state, {})
  const rain = { from: from - LEAKS.rained, until: from + LEAKS.lasts }
  const leaksAt = from + 5
  const { random } = state.troubles
  return { ...state, troubles: { random, day, rain, leaksAt } }
}

const REHEARSALS: Readonly<Record<string, Rehearse>> = {
  "roof-leaks": rehearseRoofLeaks,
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
