import type { Config } from "./config"
import { plungingIn } from "./erupting"
import { isFlooded, stepsToUnblock } from "./flood"
import { toiletIdOf, workAfter } from "./jobs"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { withWishGranted } from "./wishes"
import type { World } from "./world"

/*
 * A toilet that a guest has called about, as it is blocked. It is a job in their
 * bathroom like others: see jobs.ts. How far it is stays with what they want, so it
 * is over as they go down to check out. One that has run over is of the same kind, but
 * its water never rises again: see flood.ts.
 */

/** The guests after a step, given the id of the job each person worked on. */
export const stepToilets = (
  world: World,
  state: Pick<GameState, "step" | "playFrom" | "guests" | "geyser">,
  worked: readonly string[],
  config: Config,
): GameState["guests"] => {
  const { step, guests } = state
  return shared(
    guests,
    guests.map((guest): Guest => {
      const { wants, room } = guest
      if (wants?.what !== "toilet" || room === null) return guest
      // It is all one then: see geyser.ts.
      if (plungingIn(state, room, config)) return guest
      const { work: before = 0, ...wish } = wants
      const after = workAfter(worked, toiletIdOf(room), before)
      const work = isFlooded(state, guest, config)
        ? Math.max(before, after)
        : after
      if (work === before) return guest
      if (work >= stepsToUnblock(state, guest, config))
        return withWishGranted(world, guest, step, config)
      return { ...guest, wants: work > 0 ? { ...wish, work } : wish }
    }),
  )
}
