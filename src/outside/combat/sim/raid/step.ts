import type { FightingInputs } from "../yard/input"
import type { Arena } from "../yard/arena"
import { YARD, type Numbers } from "../yard/numbers"
import type { Fighter, Yard } from "../yard/state"
import { stepIn } from "../yard/step"
import { stepMinds } from "./minds"
import { callsIn, noisesOf, type Carried, type Noise } from "./noises"
import { RAID } from "./numbers"
import { stepStabs } from "./stabs"

/* One step of going out: that of the yard, but nobody knows of anybody whom they neither see nor hear. */

/** The yard's numbers, but one can walk and run, and pulls the trigger for each shot. */
export const RAID_YARD: Numbers = {
  ...YARD,
  ...{
    paces: RAID.paces,
    outside: { ...RAID.hands, holds: RAID.pistol.holds },
  },
}

/** The same numbers while there is a surge, in which all of them are on edge. */
export const withSurge = (numbers: Numbers): Numbers => ({
  ...numbers,
  edge: RAID.surge,
})

/** The same fighter, with since when they stand still. */
const withStands = (fighter: Fighter, was: Fighter, now: number): Fighter => {
  const isStill =
    !fighter.goes && fighter.rolls === undefined && was.rolls === undefined
  if (isStill === (fighter.stands !== undefined)) return fighter
  if (isStill) return { ...fighter, stands: now }
  const { stands: _, ...rest } = fighter
  void _
  return rest
}

export const stepRaid = (
  arena: Arena,
  yard: Yard,
  step: number,
  inputs: FightingInputs,
  /** What is to be heard besides what they do. */
  heard: readonly Noise[] = [],
  carried: Carried = {},
  numbers: Numbers = RAID_YARD,
): Yard => {
  const now = step + 1
  const next = stepIn(
    ...([arena, yard, step, inputs, numbers] as const),
    (then, around) => {
      const stabbed = stepStabs(arena, then, now, around.numbers)
      const noises = [
        ...noisesOf(yard.fighters, then.fighters, carried),
        ...heard,
        ...callsIn(then.foes, now),
      ]
      return {
        ...stabbed,
        ...stepMinds({ ...then, ...stabbed }, noises, around, carried),
      }
    },
  )
  const fighters = Object.fromEntries(
    Object.entries(next.fighters).map(([id, fighter]) => [
      id,
      withStands(fighter, yard.fighters[id], now),
    ]),
  )
  return { ...next, fighters }
}
