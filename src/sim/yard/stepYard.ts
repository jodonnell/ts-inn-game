import type { Inputs } from "../input"
import { stepRaid } from "../raid/step"
import type { GameState } from "../state"
import { stepStroll } from "../town/stroll"
import { arenaIn } from "./arena"
import { YARD } from "./numbers"
import type { Yard } from "./state"
import { stepIn } from "./step"

/** A step of a game that is a fight. All else in it stands still. */
export const stepYard = (state: GameState, yard: Yard, inputs: Inputs) => ({
  ...state,
  step: state.step + 1,
  yard: yard.stroll
    ? stepStroll(yard, yard.stroll, state.step, inputs)
    : yard.raid
      ? stepRaid(arenaIn(yard), yard, state.step, inputs)
      : stepIn(arenaIn(yard), yard, state.step, inputs, YARD),
})
