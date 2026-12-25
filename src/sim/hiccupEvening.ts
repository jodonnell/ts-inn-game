import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins shortly before somebody gets the hiccups: to try that out, without
 * playing all days before it. No game of players begins so.
 */

/** How long before it, in minutes of the clock. */
// 13 seconds
const BEFORE = 20

/** A sleeping guest, with their whole stay so many days later, and long enough. */
const movedOn = (guest: Guest, days: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  return {
    ...guest,
    ...{ cameOn: cameOn + days, checksOut: Math.max(checksOut, 1) + days },
    ...(alarm !== undefined && { alarm: alarm + minutes }),
    tired: { ...tired, at: tired.at + minutes },
    restless: { ...restless, at: restless.at + minutes },
    ...(craving && { craving: { ...craving, at: craving.at + minutes } }),
  }
}

/**
 * The guests of the first morning live through a later day, on which nobody comes in or
 * rings, up to its evening.
 */
export const hiccupEvening = (
  world: World,
  { seed, players }: Omit<GameOptions, "scene">,
  config: Config = CONFIG,
): GameState => {
  const day = config.troubles.fromDay
  const midnight = day * MINUTES_PER_DAY
  const hiccupsAt = midnight + config.troubles.hiccups.comes.from
  const game = createGame(world, { seed, players })
  let state: GameState = {
    ...{ ...game, mud: [], goose: "gone", pileUp: 0, paidUp: day - 1 },
    step: stepsIn(midnight, config),
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => movedOn(guest, day)),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // As if each room that the storm gets into had been repaired since
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    fire: { ...game.fire, fed: game.fire.fed + midnight },
    arrivals: { day, came: 0, due: [] },
    phone: { ...game.phone, day },
    troubles: { ...game.troubles, day, hiccupsAt },
  }
  while (timeOf(state, config) < hiccupsAt - BEFORE)
    state = tick(world, state, {}, config)
  return state
}
