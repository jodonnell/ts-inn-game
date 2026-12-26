import type { Inputs } from "../input"
import type { Arena } from "../yard/arena"
import { YARD, type Numbers } from "../yard/numbers"
import type { Fighter, Yard } from "../yard/state"
import { stepIn } from "../yard/step"
import { stepSwings } from "./arms"
import { stepFinds } from "./finds"
import { stepMinds } from "./minds"
import { callsIn, noisesOf } from "./noises"
import { RAID } from "./numbers"
import { firstOuting } from "./outing"

/* One step of going out: that of the yard, but nobody knows of anybody whom they neither see nor hear. */

/** The yard's numbers, but one can walk and run. */
export const RAID_YARD: Numbers = { ...YARD, paces: RAID.paces }

const isOver = ({ phase: { kind } }: Yard) => kind === "lost" || kind === "won"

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
  inputs: Inputs,
): Yard => {
  const now = step + 1
  const next = stepIn(
    ...([arena, yard, step, inputs, RAID_YARD] as const),
    (then, around) => {
      const swung = stepSwings(then, now, around.numbers)
      const noises = [
        ...noisesOf(yard.fighters, then.fighters),
        ...callsIn(then.foes, now),
      ]
      return { ...swung, ...stepMinds({ ...then, ...swung }, noises, around) }
    },
  )
  if (isOver(yard) && !isOver(next)) {
    const players = Object.keys(yard.fighters)
    return firstOuting({ seed: next.seed, players, step: now })
  }
  const fighters = Object.fromEntries(
    Object.entries(next.fighters).map(([id, fighter]) => [
      id,
      withStands(fighter, yard.fighters[id], now),
    ]),
  )
  return stepFinds(arena, { ...next, fighters }, now)
}
