import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins on a later day, shortly before two guests stop speaking to each other:
 * to try that out, and for tests. No game of players begins so.
 */

/** How long before that it begins, in minutes of the clock. */
// 13 seconds
const BEFORE = 20

/** A sleeping guest, with their whole stay so many days later. */
const movedOn = (guest: Guest, days: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  return {
    ...guest,
    // And a night longer, so that it isn't the last day of all of them
    ...{ cameOn: cameOn + days, checksOut: checksOut + days + 1 },
    ...(alarm !== undefined && { alarm: alarm + minutes }),
    tired: { ...tired, at: tired.at + minutes },
    restless: { ...restless, at: restless.at + minutes },
    ...(craving && { craving: { ...craving, at: craving.at + minutes } }),
  }
}

/** A guest who is well and stays in on that day, so that there are always two for it. */
const keptIn = (guest: Guest): Guest => {
  const {
    outing: _,
    hungover: __,
    shift: ___,
    leavesMess: ____,
    ...others
  } = guest
  void [_, __, ___, ____]
  return others
}

export const notSpeakingDay = (
  world: World,
  { seed, players }: Readonly<{ seed: number; players: readonly string[] }>,
  config: Config = CONFIG,
): GameState => {
  const day = config.troubles.fromDay
  const notSpeakingAt =
    day * MINUTES_PER_DAY + config.troubles.notSpeaking.begins.from
  const game = createGame(world, { seed, players })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => movedOn(guest, day))
  let state: GameState = {
    // Nothing is left of what the first day has for itself.
    ...{ ...game, guests, mud: [], goose: "gone", pileUp: 0 },
    step: stepsIn(day * MINUTES_PER_DAY, config),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // As if each room that the storm gets into had been repaired since
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    fire: { ...game.fire, fed: game.fire.fed + day * MINUTES_PER_DAY },
    paidUp: day - 1,
    troubles: { random: game.troubles.random, day, notSpeakingAt },
  }
  while (timeOf(state, config) < notSpeakingAt - BEFORE)
    state = tick(
      world,
      { ...state, guests: state.guests.map(keptIn) },
      {},
      config,
    )
  return { ...state, guests: state.guests.map(keptIn) }
}
