import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import { roomToReserve } from "./reservation"
import { createGame, type GameState } from "./state"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=reservation` in the address, never in the game as players have it.
 */

const SEED = 1

/**
 * An hour before somebody offers more for a reserved room, on the first day on which that
 * can be. All guests have left, and as many new ones come before that as there are other
 * rooms once the storm has closed those that it does: so it is a pity to lose one.
 */
const rehearseReservation = (
  world: World,
  players: readonly string[],
): GameState => {
  const { fromDay: day, reservation } = CONFIG.troubles
  const { apart } = CONFIG.arrivals.later
  const game = createGame(world, { seed: SEED, players })
  const midnight = day * MINUTES_PER_DAY
  const starts = midnight + reservation.bidsAt - 60
  const { troubles } = game
  const empty: GameState = {
    ...{ ...game, guests: [], mud: [], pileUp: 0 },
    step: stepsIn(starts - CONFIG.startMinute, CONFIG),
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, "rack"]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    fire: { ...game.fire, fed: starts },
    paidUp: day - 1,
  }
  const { room } = roomToReserve(world, empty, day, troubles.random, CONFIG)
  return {
    ...empty,
    arrivals: { day, came: 0, due: [starts + 5, starts + 5 + apart] },
    troubles: { ...troubles, day, ...(room && { reservation: { room } }) },
  }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseReservation>> = {
  reservation: rehearseReservation,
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
