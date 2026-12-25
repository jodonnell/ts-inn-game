import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins shortly before the hot water runs short: to try that out, without
 * playing all days before it. No game of players begins so.
 */

/** How long before, in minutes of the clock. */
// 12 seconds
const BEFORE = 20

/** A sleeping guest, as if they had come so many days later, for two nights more at least. */
const movedOn = (guest: Guest, days: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  const stays = Math.max(checksOut, 2)
  return {
    ...guest,
    ...{ cameOn: cameOn + days, checksOut: stays + days },
    ...(alarm !== undefined && {
      alarm: alarm + minutes + (stays - checksOut) * MINUTES_PER_DAY,
    }),
    tired: { ...tired, at: tired.at + minutes },
    restless: { ...restless, at: restless.at + minutes },
    ...(craving && { craving: { ...craving, at: craving.at + minutes } }),
  }
}

/** Such a game: its guests are the first day's, and have been up since the morning. */
export const hotWaterDay = (
  world: World,
  options: Omit<GameOptions, "scene">,
  config: Config = CONFIG,
): GameState => {
  const { fromDay: day, hotWater } = config.troubles
  const game = createGame(world, options)
  const midnight = day * MINUTES_PER_DAY
  const from = midnight + hotWater.begins.from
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
    troubles: {
      ...{ ...game.troubles, day },
      water: { from, until: from + hotWater.lasts },
    },
  }
  while (timeOf(state, config) < from - BEFORE)
    state = tick(world, state, {}, config)
  return state
}
