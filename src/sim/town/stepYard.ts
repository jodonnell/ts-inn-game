import type { FightingInputs } from "../yard/input"
import { YARD } from "../yard/numbers"
import type { Yard } from "../yard/state"
import { stepIn } from "../yard/step"
import { arenaIn } from "./arenaOf"
import { stepStroll } from "./stroll"

/** A step of a fight that is only tried out, or of a stroll, from the game's `step` on. */
export const stepYard = (
  yard: Yard,
  step: number,
  inputs: FightingInputs,
): Yard =>
  yard.stroll
    ? stepStroll(yard, yard.stroll, step, inputs)
    : stepIn(arenaIn(yard), yard, step, inputs, YARD)
