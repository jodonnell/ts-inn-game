import { MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import { withHourOff } from "./clocksBack"
import { CONFIG } from "./config"
import { createGame, type GameState, type Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=clocks` in the address, never in the game as players have it.
 */

type Rehearse = (world: World, players: readonly string[]) => GameState

/** Two early guests of this game come out before 7:30 AM, one of them for a coffee. */
const SEED = 11

/** A Monday, for who works to go to work too early. */
const DAY = 3

/** Somebody who has slept at the inn since the day before, and wakes at about 7 AM. */
const asleep = (
  { hungover: _, abed: __, ...guest }: Guest,
  index: number,
  now: number,
): Guest => {
  void [_, __]
  const checksOut = DAY + (index % 2)
  return {
    ...{ ...guest, checksOut, cameOn: DAY - 1, abed: true },
    alarm: checksOut * MINUTES_PER_DAY + CONFIG.wakeToCheckOut.to,
    tired: { ...guest.tired, level: 45_000, at: now, isFalling: true },
  }
}

/** The morning after the clocks went back, as players get up, in an inn with nothing else wrong. */
const rehearseClocks: Rehearse = (world, players) => {
  const { newDay, startMinute, bedtime, troubles } = CONFIG
  const midnight = DAY * MINUTES_PER_DAY
  const game = createGame(world, { seed: SEED, players })
  const now = midnight + newDay
  const sleepers = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest, index) => asleep(guest, index, now))
  const { guests, random } = withHourOff(sleepers, game.troubles.random)
  let state: GameState = {
    ...{ ...game, guests, mud: [], visit: { served: 1 } },
    step: (game.playFrom ?? 0) + stepsIn(now - startMinute, CONFIG),
    troubles: {
      random,
      day: Math.max(DAY, troubles.fromDay),
      clocksBack: true,
    },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    // The storm has been, and what it did is repaired.
    stormHit: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
  }
  while (minutesAt(playStepAt(state), CONFIG) < midnight + bedtime.wakeAt)
    state = tick(world, state, {})
  return state
}

const REHEARSALS: Readonly<Record<string, Rehearse>> = {
  clocks: rehearseClocks,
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
