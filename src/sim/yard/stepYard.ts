import type { Inputs } from "../input"
import { stepRaid } from "../raid/step"
import type { GameState } from "../state"
import { arenaOf } from "./arena"
import { YARD } from "./numbers"
import type { Yard } from "./state"
import { stepIn } from "./step"

/** A step of a game that is a fight. All else in it stands still. */
export const stepYard = (state: GameState, yard: Yard, inputs: Inputs) => ({
  ...state,
  step: state.step + 1,
  yard: yard.raid
    ? stepRaid(arenaOf(yard.arena), yard, state.step, inputs)
    : stepIn(arenaOf(yard.arena), yard, state.step, inputs, YARD),
})
