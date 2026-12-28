import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { tick as tickInn } from "@/src/sim/tick"
import { isOut } from "./people"
import { stepInnAlone, stepStreetAlone, stepTown } from "./stepTown"
import { stepYard } from "@/src/outside/town/sim/stepYard"
import type { World } from "@/src/sim/world"
import type { WholeState } from "./state"

/** A step where nobody is out in the town: of a fight, for which the inn stands still, or the inn. */
const stepInside = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  config: Config,
): WholeState => {
  if (was.yard)
    return {
      ...{ ...was, step: was.step + 1 },
      yard: stepYard(was.yard, was.step, inputs),
    }
  return tickInn(before, was, inputs, config)
}

/**
 * The same as somebody's own window foresees it, while anybody is out: only the place that they
 * are in goes on, as nothing of the other is seen there.
 */
export const foresee = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  id: string,
): WholeState => {
  if (!was.town?.night) return tick(before, was, inputs)
  return isOut(was, id)
    ? stepStreetAlone(before, was, inputs)
    : stepInnAlone(before, was, inputs, (state, given, config) =>
        stepInside(before, state, given, config),
      )
}

/** One step of the whole game: see `tick` of the inn, which keeps what it doesn't know of. */
export const tick = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  config: Config = CONFIG,
): WholeState =>
  was.town
    ? stepTown(before, was, was.town, inputs, (state, given, own) =>
        stepInside(before, state, given, own),
      )
    : stepInside(before, was, inputs, config)
