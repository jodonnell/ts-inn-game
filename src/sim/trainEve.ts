import { dayOf, MINUTES_PER_DAY, minutesAt, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import { soberedUp } from "./hangovers"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * A game that begins on the evening before a train: to try that out, without playing all
 * days before it. No game of players begins so.
 */

/** So many minutes before players can go to bed. */
// 6 seconds
const BEFORE = 10

/** A guest of the first morning, asleep since now, who leaves on this day. */
const goneToBed = (
  guest: Guest,
  now: number,
  day: number,
  config: Config,
): Guest => {
  const { tiredness, wakeToCheckOut } = config
  const { tired, restless, craving } = guest
  return {
    ...soberedUp(guest, now, config),
    ...{ doing: "sleeping", abed: true, checksOut: day },
    alarm: day * MINUTES_PER_DAY + wakeToCheckOut.from,
    tired: { ...tired, level: tiredness.full, at: now, isFalling: true },
    restless: { ...restless, level: 0, at: now },
    ...(craving && { craving: { ...craving, level: 0, at: now } }),
  }
}

export const trainEve = (
  world: World,
  options: Omit<GameOptions, "scene">,
  config: Config = CONFIG,
): GameState => {
  const game = createGame(world, options)
  const { fromDay } = config.troubles
  const step = stepsIn(
    fromDay * MINUTES_PER_DAY +
      config.bedtime.from -
      BEFORE -
      config.startMinute,
    config,
  )
  const now = Math.floor(minutesAt(step, config))
  const today = dayOf(now, config)
  return {
    ...{ ...game, step, mud: [], goose: "gone", pileUp: 0 },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => goneToBed(guest, now, today + 1, config)),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // As if each room that the storm gets into had been repaired since
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    fire: { ...game.fire, fed: now },
    arrivals: { ...game.arrivals, day: today, due: [] },
    paidUp: today - 1,
    troubles: { ...game.troubles, day: today, trainOn: today + 1 },
  }
}
