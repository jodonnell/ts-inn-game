import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { bringPlumber } from "./plumber"
import { createGame } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins on a later day, as a plumber comes whom nobody has called: to try that
 * out, and for tests. No game of players begins so. See plumber.ts.
 */

/** A sleeping guest, with their whole stay so many days later. */
const movedOn = (guest: Guest, days: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  return {
    ...guest,
    ...{ cameOn: cameOn + days, checksOut: checksOut + days },
    ...(alarm !== undefined && { alarm: alarm + minutes }),
    tired: { ...tired, at: tired.at + minutes },
    restless: { ...restless, at: restless.at + minutes },
    ...(craving && { craving: { ...craving, at: craving.at + minutes } }),
  }
}

export const plumberDay = (
  world: World,
  {
    seed,
    players,
    isReal,
  }: Readonly<{ seed: number; players: readonly string[]; isReal: boolean }>,
  config: Config = CONFIG,
): GameState => {
  const day = config.troubles.fromDay
  const comes = day * MINUTES_PER_DAY + config.troubles.plumber.comes.from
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
    troubles: { random: game.troubles.random, day },
  }
  while (timeOf(state, config) < comes) state = tick(world, state, {}, config)
  const there = bringPlumber(world, state, config)
  return {
    ...there,
    guests: there.guests.map((guest) =>
      guest.plumber
        ? { ...guest, plumber: { ...guest.plumber, isReal } }
        : guest,
    ),
  }
}
