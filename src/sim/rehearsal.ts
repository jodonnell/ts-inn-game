import { MINUTES_PER_DAY, stepsIn } from "./clock"
import { CONFIG } from "./config"
import type { PurposeId } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { drawStorm } from "./troubles"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=storm-in` in the address, never in the game as players have it. All that is
 * the first day's is over then, and the inn is tidy.
 */

/** Monday would have those at work who are here for that. */
// Sunday, at 7:50 AM
const STORMY = 2
const MORNING = 7 * 60 + 50
const SEED = 1
/** What those who slept there from the start are here for, in turns. */
const HERE_FOR: readonly PurposeId[] = ["vacation", "rest"]

/** Somebody who has slept well, and is about to wake. */
const wakesSoon = (guest: Guest, i: number, now: number): Guest => {
  const { alarm: _, worksHere: __, hungover: ___, ...rested } = guest
  void [_, __, ___]
  const { restedAt } = CONFIG.tiredness
  const level = restedAt + guest.tired.falls * 10 * (i + 1)
  return {
    ...{ ...rested, purpose: HERE_FOR[i % HERE_FOR.length] },
    checksOut: STORMY + 2,
    tired: { ...guest.tired, level, at: now, isFalling: true },
    restless: { ...guest.restless, level: 0, at: now },
    ...(guest.craving && { craving: { ...guest.craving, at: now } }),
  }
}

const rehearseStormIn = (
  world: World,
  players: readonly string[],
): GameState => {
  const game = createGame(world, { seed: SEED, players })
  const now = STORMY * MINUTES_PER_DAY + MORNING
  const step = stepsIn(now - CONFIG.startMinute, CONFIG)
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest, i) => wakesSoon(guest, i, now))
  const damaged = Object.entries(world.guestRooms).flatMap(
    ([room, { closesOn }]) => (closesOn === undefined ? [] : [room]),
  )
  const isBed = (id: string) => id !== world.coffee?.machine
  return {
    ...{ ...game, step, guests, mud: [], pileUp: 0, goose: "gone" },
    wind: null,
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    fixtures: Object.fromEntries(
      Object.entries(game.fixtures).map(([id, fixture]) => [
        id,
        isBed(id) ? { done: true, work: 0 } : fixture,
      ]),
    ),
    fire: { fed: now, work: 0 },
    stormHit: Object.fromEntries(damaged.map((room) => [room, 0])),
    reopensOn: Object.fromEntries(damaged.map((room) => [room, STORMY])),
    troubles: drawStorm(STORMY, game.troubles.random, CONFIG),
  }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseStormIn>> = {
  "storm-in": rehearseStormIn,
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
