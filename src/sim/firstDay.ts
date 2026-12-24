import { playStepAt, stepsIn, timeAfter } from "./clock"
import type { Config } from "./config"
import { mayBegin } from "./disasters"
import { endingStartOf } from "./ending"
import { goesOn } from "./laundry"
import { stepPileUp } from "./pileUp"
import { cutPower, isPowerOut } from "./power"
import type { GameState } from "./state"
import { stepWind } from "./wind"
import type { World } from "./world"

/*
 * What goes wrong on the first day, and when. It follows from the state alone, so it is
 * the same for every player. How it ends is in ending.ts.
 */

/** The wind, once it may rise. */
const windIfDue = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { wind: from, windBy: by } = config.firstDay
  const isHeld = !state.wind && !mayBegin(state, { from, by }, config)
  return isHeld ? state : stepWind(world, state, config)
}

/** Those who are to come in from the street stay away for as long as they aren't to begin. */
const holdCrowd = (state: GameState, config: Config): GameState => {
  const { day, came, due } = state.arrivals
  const [first] = due
  const next = timeAfter(state, config)
  if (day > 0 || came > 0 || first === undefined || next < first) return state
  const { arrivals, firstDay } = config
  const when = { from: arrivals.comes.from, by: firstDay.crowdBy }
  if (mayBegin(state, when, config)) return state
  // All of them, so that they still come one behind the other
  const later = Math.floor(next) + 1 - first
  const held = due.map((time) => time + later)
  return { ...state, arrivals: { day, came, due: held } }
}

/** Whether lightning is to put the power out now: after the crowd, and only once. */
const isPowerDue = (state: GameState, config: Config): boolean => {
  const { powerOut: from, powerBy: by, quiet } = config.firstDay
  const isTooLate =
    playStepAt(state) >= stepsIn(quiet - config.startMinute, config)
  const isInTurn = state.power === null && state.arrivals.due.length === 0
  return isInTurn && !isTooLate && mayBegin(state, { from, by }, config)
}

/** The state after a step of play, with what goes wrong in it. */
export const stepFirstDay = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  if (before.playFrom === null) return before
  const held = holdCrowd(windIfDue(world, before, config), config)
  const state = stepPileUp(world, held, config)
  if (isPowerDue(state, config)) return cutPower(state)
  // Nobody has seen to it all evening, but the ending is to be seen.
  if (
    playStepAt(state) === endingStartOf("headlights", state, config) &&
    isPowerOut(state)
  )
    return {
      ...{ ...state, power: { back: state.step } },
      laundry: goesOn(state, config),
    }
  return state
}
