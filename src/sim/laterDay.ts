import { MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import type { GameState, Guest } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * A game that begins on a later day, a little before an event: to try that out, without
 * playing all days before it. No game of players begins so.
 */

/** The events that there are to ask for. */
export const LATER_EVENTS = ["surprise-party"] as const
export type LaterEventId = (typeof LATER_EVENTS)[number]

/** How long before the event it begins, in minutes of the clock. */
// 19 seconds
const BEFORE = 30

export type LaterDayOptions = Readonly<{
  seed: number
  players: readonly string[]
  /** The id of the event. */
  event: LaterEventId
}>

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

/**
 * The morning of the first day, as if it were that of a later one: the same guests are
 * asleep in their rooms, but there is no walk-in, and nothing is left of what the first day
 * has for itself.
 */
const morningOf = (
  world: World,
  { seed, players }: LaterDayOptions,
  day: number,
  config: Config,
): GameState => {
  const game = createGame(world, { seed, players })
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => movedOn(guest, day))
  return {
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
  }
}

/** A game that begins shortly before this event, on a day that brings nothing else. */
export const laterDay = (
  world: World,
  options: LaterDayOptions,
  config: Config = CONFIG,
): GameState => {
  const { fromDay, party } = config.troubles
  const morning = morningOf(world, options, fromDay, config)
  const at = fromDay * MINUTES_PER_DAY + party.comes.from
  const { random } = morning.troubles
  let state: GameState = {
    ...morning,
    troubles: { random, day: fromDay, partyAt: at },
  }
  while (timeOf(state, config) < at - BEFORE)
    state = tick(world, state, {}, config)
  return state
}
