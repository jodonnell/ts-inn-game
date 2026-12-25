import { MINUTES_PER_DAY, stepsIn } from "./clock"
import type { Config } from "./config"
import { createGame, type GameOptions } from "./createGame"
import { freshPot } from "./pot"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days, on demand: to try it out without playing up to there.
 * No player ever gets to this.
 */

/** The tidy inn on the first of the later days, at so many minutes of it, with nobody in it. */
const laterDay = (
  world: World,
  options: GameOptions,
  minute: number,
  config: Config,
): GameState => {
  const day = config.troubles.fromDay
  const game = createGame(world, options)
  const { guestRooms, coffee } = world
  return {
    ...{ ...game, guests: [], mud: [], goose: "gone" },
    step: stepsIn(day * MINUTES_PER_DAY + minute - config.startMinute, config),
    fire: { ...game.fire, fed: day * MINUTES_PER_DAY + minute },
    troubles: { ...game.troubles, day },
    // All of the first day is long over.
    pileUp: -config.stepsPerDay,
    stormHit: Object.fromEntries(
      Object.entries(guestRooms).flatMap(([room, { closesOn }]) =>
        closesOn === undefined ? [] : [[room, 0]],
      ),
    ),
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((id) => [
        id,
        id === coffee?.machine ? freshPot(game, config) : NOTHING_TO_DO,
      ]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
  }
}
const NOTHING_TO_DO = { done: true, work: 0 }

const STARTS = {
  /** The bus stops ten minutes after 11 AM: see bus.ts. */
  "tour-bus": (world: World, options: GameOptions, config: Config) => {
    const { from } = config.troubles.bus.comes
    const start = laterDay(world, options, from, config)
    const { day } = start.troubles
    const busAt = day * MINUTES_PER_DAY + from + 10
    return { ...start, troubles: { ...start.troubles, busAt } }
  },
} as const

type EventId = keyof typeof STARTS
export const EVENTS = Object.keys(STARTS) as readonly EventId[]

/** A game that starts right before an event, by its name, or nothing if there is none. */
export const eventOnDemand = (
  world: World,
  name: string | null,
  options: GameOptions,
  config: Config,
): GameState | undefined => {
  const event = EVENTS.find((each) => each === name)
  return event && STARTS[event](world, options, config)
}
