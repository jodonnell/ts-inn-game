import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { countedOn } from "@/src/shared/sim/state"
import { tick as tickInn } from "@/src/sim/tick"
import { TOWN_CONFIG } from "./config"
import { stepOpening } from "./opening"
import { isOut } from "./people"
import { stepInnAlone, stepStreetAlone, stepTown } from "./stepTown"
import { stepYard } from "@/src/outside/town/sim/stepYard"
import { worldOf } from "@/src/sim/wings"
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
  inn: World,
  was: WholeState,
  inputs: Inputs,
  id: string,
): WholeState => {
  const before = worldOf(inn, was)
  const { night, opening } = was.town ?? {}
  // In the opening all are always in the same place.
  if (!night || opening) return tick(before, was, inputs)
  return isOut(was, id)
    ? stepStreetAlone(before, was, inputs)
    : stepInnAlone(before, was, inputs, (state, given, config) =>
        stepInside(before, state, given, config),
      )
}

const stepOf = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  config: Config,
): WholeState => {
  const { town } = was
  if (!town) return stepInside(before, was, inputs, config)
  const inTown = (state: WholeState, given: Inputs) =>
    stepTown(before, state, state.town!, given, (now, each, own) =>
      stepInside(before, now, each, own),
    )
  const { opening } = town
  if (!opening) return inTown(was, inputs)
  return stepOpening(before, was, town, opening, inputs, {
    out: inTown,
    // Nothing of the town is to be bought or done there yet.
    home: (state, given) => stepInside(before, state, given, TOWN_CONFIG),
  })
}

/**
 * One step of the whole game: see `tick` of the inn, which keeps what it doesn't know of. All of it goes
 * on in the inn with the wings that are open.
 */
export const tick = (
  before: World,
  was: WholeState,
  inputs: Inputs,
  config: Config = CONFIG,
): WholeState =>
  countedOn(was, stepOf(worldOf(before, was), was, inputs, config))
