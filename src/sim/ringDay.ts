import { dayOf, minutesAt, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins on a later day, a little before a ring goes down a drain: to try that
 * out, without playing all days before it. No game of players begins so.
 */

/** How many seconds before that it begins. */
const BEFORE = 12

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

/** The first day as if it were a later one, with nothing left of what it has for itself. */
export const ringDay = (
  world: World,
  { seed, players }: Readonly<{ seed: number; players: readonly string[] }>,
  config: Config = CONFIG,
): GameState => {
  const day = config.troubles.fromDay
  const midnight = day * MINUTES_PER_DAY
  const game = createGame(world, { seed, players })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => movedOn(guest, day))
  const morning: GameState = {
    ...{ ...game, guests, mud: [], goose: "gone", pileUp: 0 },
    step: stepsIn(midnight, config),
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
    paidUp: day - 1,
    troubles: {
      ...game.troubles,
      day,
      ringAt: midnight + config.troubles.ring.comes.from,
    },
  }
  // Somebody has to be in their room for it, so it is played until they are, and then a bit
  // of that is taken back.
  const states = [morning]
  for (let state = morning; !state.ring; states.push(state)) {
    state = tick(world, state, {}, config)
    if (dayOf(timeOf(state, config), config) > day) return morning
    if (states.length > BEFORE * config.stepsPerSecond) states.shift()
  }
  const [begins] = states
  const { ring } = states.at(-1)!
  const ringAt = Math.floor(
    minutesAt(ring!.since - (begins.playFrom ?? 0), config),
  )
  return { ...begins, troubles: { ...begins.troubles, ringAt } }
}
