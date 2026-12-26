import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { tick as tickInn } from "@/src/sim/tick"
import { stepTown } from "@/src/sim/town/step"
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
