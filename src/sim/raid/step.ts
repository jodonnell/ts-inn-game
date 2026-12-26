import type { Inputs } from "../input"
import type { Arena } from "../yard/arena"
import { isUp } from "../yard/fighters"
import { YARD } from "../yard/numbers"
import type { Fighter, Foe, Yard } from "../yard/state"
import { stepIn } from "../yard/step"
import { firstOuting } from "./outing"
import { isSeen } from "./sight"

/* One step of going out: that of the yard, but nobody knows of anybody they don't see. */

/** For now they see as far as this, all round. */
const SEES = { near: 8 * 3200, half: 0, far: 0 }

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
  const next = stepIn(arena, yard, step, inputs, YARD)
  if (yard.phase.kind === "lost" && next.phase.kind !== "lost") {
    const players = Object.keys(yard.fighters)
    return firstOuting({ seed: next.seed, players, step: now })
  }
  const up = Object.values(yard.fighters).filter(isUp)
  const foes: Record<string, Foe> = {}
  for (const id in next.foes) {
    const [was, foe] = [yard.foes[id], next.foes[id]]
    const isAwake =
      was.does !== "walks" ||
      foe.left < was.left ||
      foe.push !== undefined ||
      up.some((each) => isSeen(arena, { ...was, aim: was.way }, SEES, each))
    foes[id] = isAwake ? foe : was
  }
  const fighters = Object.fromEntries(
    Object.entries(next.fighters).map(([id, fighter]) => [
      id,
      withStands(fighter, yard.fighters[id], now),
    ]),
  )
  return { ...next, foes, fighters }
}
