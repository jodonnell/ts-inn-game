import type { WholeState } from "./state"

/*
 * What the scrubber is made better by, step by step: a bigger filter. How each is built is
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
