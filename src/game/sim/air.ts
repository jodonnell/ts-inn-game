import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import type { BadAir } from "@/src/sim/badAir"
import { isPowerOut } from "@/src/sim/power"
import { FILTER } from "./events/numbers"
import { OPENS_ON } from "./firstMorning"
import { BATTERY, batteryOf, hasStep, withBattery } from "./scrubber"
import type { WholeState } from "./state"

/*
 * The air at the inn. The scrubber beside the generator keeps it good, for as long as there is
 * power, or something left in its battery, and its filter isn't full. It takes no fuel of its own. Without it the air gets worse, for hours before anybody
 * is in danger.
 */

/**
 * The air is counted in steps: so many without the scrubber are left in good air. That is half
 * a day. With the scrubber it clears so many times as fast.
 */
export const AIR = {
  holds: CONFIG.stepsPerDay / 2,
  /** So many more with a bigger filter: good air for twice as long. */
  holdsMore: CONFIG.stepsPerDay / 6,
  clears: 2,
  /** Below this it is bad: after four hours of the clock. */
  badBelow: CONFIG.stepsPerDay / 3,
} as const

export type AirIs = "good" | "bad" | "none"

type Aired = Pick<WholeState, "town" | "projects">

/** How much of it there is at best. */
export const airHeld = (state: Aired): number =>
  AIR.holds + (hasStep(state, "filter") ? AIR.holdsMore : 0)

/** How much of it there is. The town keeps it only while it isn't as good as it can be. */
export const airOf = (state: Aired): number => state.town?.air ?? airHeld(state)

export const airIs = (state: Aired): AirIs => {
  const air = airOf(state)
  if (air === 0) return "none"
  return air < AIR.badBelow ? "bad" : "good"
}

/** What the inn is told of it in each step, while it isn't good: see badAir.ts in src/sim. */
export const badAirOf = (state: Aired): BadAir => {
  if (airIs(state) === "good") return {}
  const share = airOf(state) / AIR.badBelow
  return { badAir: share > 2 / 3 ? 1 : share > 1 / 3 ? 2 : 3 }
}

/** For how many steps the scrubber still runs once its filter is full. */
export const graceOf = (state: Pick<WholeState, "projects">): number =>
  FILTER.grace * (hasStep(state, "filter") ? FILTER.bigger : 1)

/** Whether the filter of the scrubber has been full for too long: see events/filter.ts. */
export const isClogged = (state: Aired & Pick<WholeState, "step">): boolean => {
  const { step, town } = state
  const filter = town?.events?.filter
  return (
    filter !== undefined &&
    filter.doneAt === undefined &&
    step - filter.since >= graceOf(state)
  )
}

/** Whether the scrubber runs by itself, as there is no power. */
export const isOnBattery = (state: WholeState): boolean =>
  isPowerOut(state) && batteryOf(state) > 0 && !isClogged(state)

/** Whether the scrubber runs. */
export const isScrubbing = (state: WholeState): boolean =>
  isPowerOut(state) ? isOnBattery(state) : !isClogged(state)

/** Of so many steps, in how many it runs. */
const scrubsIn = (state: WholeState, steps: number): number => {
  if (!isScrubbing(state)) return 0
  return isPowerOut(state) ? Math.min(batteryOf(state), steps) : steps
}

/** The state with its battery charged for so many steps, or used up by them. */
const stepBattery = (state: WholeState, steps: number): WholeState => {
  if (!hasStep(state, "battery")) return state
  const left = batteryOf(state)
  return withBattery(
    state,
    isPowerOut(state)
      ? left - scrubsIn(state, steps)
      : Math.min(BATTERY.runs, left + BATTERY.charges * steps),
  )
}

/** The state with so much of it, or as much as there can be. */
export const withAir = (state: WholeState, air: number): WholeState => {
  const { air: before, ...town } = state.town!
  const held = airHeld(state)
  if (air === (before ?? held)) return state
  return { ...state, town: { ...town, ...(air < held && { air }) } }
}

/** The state after so many steps of the scrubber, or without it. */
export const stepAir = (
  state: WholeState,
  config: Config,
  steps = 1,
): WholeState => {
  if (!state.town) return state
  const { airing = 0 } = state.town
  const on = state.step < airing ? steps : scrubsIn(state, steps)
  const next = stepBattery(state, steps)
  if (on === steps && state.town.air === undefined) return next
  // On the first day nobody knows of any of this yet.
  if (dayOf(timeOf(state, config), config) <= OPENS_ON) return next
  const cleared = Math.min(airHeld(state), airOf(state) + AIR.clears * on)
  return withAir(next, Math.max(0, cleared - (steps - on)))
}
