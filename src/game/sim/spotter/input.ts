import {
  FIGHTING,
  type FightingInput,
} from "@/src/outside/combat/sim/yard/input"
import {
  NO_INPUT,
  ownField,
  type InputKind,
  type Inputs,
} from "@/src/shared/sim/input"

/** What one does in a step: who walks fights, and who watches flies. */
export type PilotInput = FightingInput &
  Readonly<{
    /** The drone goes up, or down. */
    climbs?: 1 | -1
  }>

const climbsIn = (sent: unknown): Pick<PilotInput, "climbs"> => {
  const climbs = ownField(sent, "climbs")
  return climbs === 1 || climbs === -1 ? { climbs } : {}
}

const read = (sent: unknown): PilotInput | null => {
  const input = FIGHTING.read(sent)
  return input && { ...input, ...climbsIn(sent) }
}

export const FLYING: InputKind = {
  ...{ read, heldOn: FIGHTING.heldOn },
  goesOn: (before: PilotInput, next: PilotInput) =>
    FIGHTING.goesOn(before, next) && before.climbs === next.climbs,
  isWalking: (input: PilotInput) =>
    FIGHTING.isWalking(input) || input.climbs !== undefined,
}

export const pilotOf = (inputs: Inputs, id: string): PilotInput =>
  read(ownField(inputs, id)) ?? NO_INPUT
