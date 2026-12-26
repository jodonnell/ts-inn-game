import type { Config } from "./config"
import { workAfter, type Work } from "./jobs"
import { PRESSING, stepsToPress } from "./kitchen"
import type { GameState, Kitchen } from "./state"

/*
 * Juice, which is pressed by whoever holds the lever down, until there is a glass of it.
 * That waits until it is put on a tray, and only then can another be made.
 */

/** The kitchen at the end of a step, given what each person worked on. */
export const stepPressing = (
  { kitchen, step }: Pick<GameState, "kitchen" | "step">,
  worked: readonly Work[],
  config: Config,
): GameState["kitchen"] => {
  if (!kitchen) return kitchen
  const { pressed = 0, ...others } = kitchen
  if (pressed === 0 && !worked.some(({ job }) => job === PRESSING))
    return kitchen
  const work = workAfter(worked, PRESSING, pressed)
  const made: Kitchen =
    work >= stepsToPress(config) ? { ...others, juice: step } : others
  return work > 0 && made === others ? { ...others, pressed: work } : made
}
