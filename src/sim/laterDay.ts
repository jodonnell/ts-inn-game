import { getUp } from "./bedtime"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf, todayOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { createGame } from "./createGame"
import { LATER_EVENTS } from "./laterEvents"
import { eventCalled, firstDayOf } from "./pickEvents"
import type { GameState, Guest } from "./state"
import { beatCalled, firstDayOfBeat, storiesBefore } from "./stories/tryOut"
import { tick } from "./tick"
import { withAsked } from "./troubles"
import type { World } from "./world"

/*
 * A game that begins on a later day, a little before an event: to try that out, without
 * playing all days before it. No game of players begins so.
 */

/** How long before the event it begins, in minutes of the clock, unless that says. */
// 19 seconds
const BEFORE = 30

export type LaterDayOptions = Readonly<{
  seed: number
  players: readonly string[]
  /**
   * The id of the event, or one way for it to go: see laterEvents.ts. Or the beat of a story, or
   * what was done before that: see stories/tryOut.ts.
   */
  event: string
  /** The first one on which the event may come, unless it says. */
  day?: number
}>

/** A sleeping guest, with their whole stay so many days later, as it is by `now`. */
const movedOn = (guest: Guest, days: number, now: number): Guest => {
  const minutes = days * MINUTES_PER_DAY
  const later = <T extends Readonly<{ at: number }>>(meter: T): T => ({
    ...meter,
    at: Math.min(meter.at + minutes, now),
  })
  const { cameOn, checksOut, alarm, tired, restless, craving } = guest
  return {
    ...guest,
    ...{ cameOn: cameOn + days, checksOut: checksOut + days },
    ...(alarm !== undefined && { alarm: alarm + minutes }),
    ...{ tired: later(tired), restless: later(restless) },
    ...(craving && { craving: later(craving) }),
  }
}

/**
 * The morning of the first day, as if it were that of a later one: the same guests are
 * asleep in their rooms, but there is no walk-in, and nothing is left of what the first day
 * has for itself. It is earlier than that if it is to be, while they still sleep.
 */
const morningOf = (
  world: World,
  { seed, players }: Pick<LaterDayOptions, "seed" | "players">,
  day: number,
  begins: number,
  config: Config,
): GameState => {
  const game = createGame(world, { seed, players })
  const step = stepsIn(
    Math.min(day * MINUTES_PER_DAY, begins - config.startMinute),
    config,
  )
  const now = timeOf({ ...game, step }, config)
  const guests = game.guests
    .filter(({ wasHere }) => wasHere)
    .map((guest) => movedOn(guest, day, now))
  return {
    ...{ ...game, guests, mud: [], goose: "gone", pileUp: 0 },
    step,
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
    paidUp: day - 1,
  }
}

/**
 * A game that begins at this time, in minutes since the first midnight, on a later day. What
 * `prepare` says is changed in the morning before, from which it is played until then, and
 * what `keep` says in each step of that.
 */
export const gameFrom = (
  world: World,
  options: Pick<LaterDayOptions, "seed" | "players">,
  begins: number,
  prepare: (morning: GameState) => GameState,
  config: Config,
  keep: (state: GameState) => GameState = (state) => state,
): GameState => {
  const day = dayOf(begins, config)
  let state = keep(prepare(morningOf(world, options, day, begins, config)))
  while (timeOf(state, config) < begins)
    state = keep(tick(world, state, {}, config))
  return state
}

/** A game that begins shortly before this event, on a day that brings nothing else. */
export const laterDay = (
  world: World,
  options: LaterDayOptions,
  config: Config = CONFIG,
): GameState => {
  const { event: name, day } = options
  const beat = beatCalled(name)
  const asked = eventCalled(LATER_EVENTS, name)
  const event = beat?.id ?? asked?.id ?? name
  const from =
    day ??
    (beat
      ? firstDayOfBeat(beat, name, config)
      : firstDayOf(LATER_EVENTS, event, config))
  const tryOut = beat?.tryOut ?? asked?.tryOut ?? {}
  const { before = BEFORE, prepare, keep, inBed } = tryOut
  const way = asked?.tryOut?.ways?.[name]
  // By the random numbers of the game, so it is known before the morning is.
  const drawn = withAsked(
    createGame(world, options),
    ...([event, from, config] as const),
  )
  const { at } = drawn.troubles.due.find(({ id }) => id === event)!
  const begins = at - before
  const begun = gameFrom(
    // The event has to begin in it too.
    ...([world, options, Math.min(begins, at - 1)] as const),
    (morning) => {
      const state = {
        ...{ ...morning, troubles: drawn.troubles },
        ...(beat && storiesBefore(beat, name, from, config)),
      }
      return prepare?.(world, state, config) ?? state
    },
    config,
    keep,
  )
  let played = begun
  while (timeOf(played, config) < begins)
    played = tick(world, played, {}, config)
  const state = way?.(played) ?? played
  if (!inBed) return state
  const today = todayOf(state, config)
  const players = state.players.map((each) => ({
    ...getUp(each),
    inBed: today,
  }))
  return { ...state, players }
}
