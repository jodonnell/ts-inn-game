import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { tick as tickInn } from "@/src/sim/tick"
import { TOWN_CONFIG } from "./config"
import { stepOpening } from "./opening"
import { stepTown } from "./stepTown"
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
 * The same as somebody's own window foresees it: out in the town only the fight goes on, as
 * nothing of the inn is seen there.
 */
export const foresee = (
  before: World,
  was: WholeState,
  inputs: Inputs,
): WholeState =>
  was.town?.night
    ? stepTown(before, was, was.town, inputs, (state) => state, 0)
    : tick(before, was, inputs)

/** One step of the whole game: see `tick` of the inn, which keeps what it doesn't know of. */
export const tick = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  config: Config = CONFIG,
): WholeState => {
  const { town } = was
  if (!town) return stepInside(before, was, inputs, config)
  const inTown = (state: WholeState, given: Inputs, percent?: number) =>
    stepTown(
      ...([before, state, state.town!, given] as const),
      (now, each, own) => stepInside(before, now, each, own),
      percent,
    )
  const { opening } = town
  if (!opening) return inTown(was, inputs)
  return stepOpening(before, was, town, opening, inputs, {
    // The inn stands still while all are out.
    out: (state, given) => inTown(state, given, 0),
    // Nothing of the town is to be bought or done there yet.
    home: (state, given) => stepInside(before, state, given, TOWN_CONFIG),
  })
}
