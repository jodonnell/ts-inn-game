import type { FightingInputs } from "@/src/outside/combat/sim/yard/input"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { stepIn } from "@/src/outside/combat/sim/yard/step"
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
