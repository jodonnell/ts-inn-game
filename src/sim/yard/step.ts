import { inputOf, type Inputs } from "../input"
import type { Arena } from "./arena"
import { stepFighter } from "./fighters"
import type { Numbers } from "./numbers"
import { stepShot } from "./shots"
import type { Fighter, Shot, Yard } from "./state"

/** One step in an arena, from the state of the game at `step` on. */
export const stepIn = (
  arena: Arena,
  yard: Yard,
  step: number,
  inputs: Inputs,
  numbers: Numbers,
): Yard => {
  const now = step + 1
  const fighters: Record<string, Fighter> = {}
  const fired: Record<string, Shot> = { ...yard.shots }
  for (const [id, before] of Object.entries(yard.fighters)) {
    const { fighter, shot } = stepFighter(
      ...([arena, yard.seed, id, before] as const),
      ...([inputOf(inputs, id), now, numbers] as const),
    )
    fighters[id] = fighter
    if (shot) fired[`${id}-${fighter.fired}`] = shot
  }
  const shots: Record<string, Shot> = {}
  for (const [id, shot] of Object.entries(fired)) {
    const next = stepShot(arena, shot, now, numbers)
    if (next) shots[id] = next
  }
  return { ...yard, fighters, shots }
}
