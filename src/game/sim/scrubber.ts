import { CONFIG } from "@/src/sim/config"
import type { WholeState } from "./state"

/*
 * What the scrubber is made better by, step by step: a bigger filter, a battery to run on, and a seal
 * that no surge gets through: see surge.ts. How each is built is
 * in projects.ts in src/sim/config, and what the air does is in air.ts.
 */

/** In the order in which they are built. */
const STEPS = ["filter", "battery", "seal"] as const
export type ScrubberStep = (typeof STEPS)[number]

/** How many of them are done. An inn that builds nothing has none. */
const stepsDone = ({ projects }: Pick<WholeState, "projects">): number =>
  projects ? (projects.scrubber?.stage ?? STEPS.length) : 0

export const hasStep = (
  state: Pick<WholeState, "projects">,
  step: ScrubberStep,
): boolean => STEPS.indexOf(step) < stepsDone(state)

/** The battery is counted in steps that the scrubber runs on it. */
export const BATTERY = {
  // Six hours of the clock, or 3 minutes and 45 seconds
  runs: CONFIG.stepsPerDay / 4,
  /** The generator charges it so many times as fast as it runs down. */
  charges: 2,
} as const

/** What is left in it. The town keeps it only while it isn't full. */
export const batteryOf = (
  state: Pick<WholeState, "town" | "projects">,
): number =>
  hasStep(state, "battery") ? (state.town?.battery ?? BATTERY.runs) : 0

/** The state with so much left in it. */
export const withBattery = (state: WholeState, left: number): WholeState => {
  if (left === batteryOf(state)) return state
  const { battery: _, ...town } = state.town!
  void _
  const isFull = left >= BATTERY.runs
  return { ...state, town: { ...town, ...(!isFull && { battery: left }) } }
}
