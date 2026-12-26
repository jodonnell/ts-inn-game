import { inputOf, type Inputs } from "../input"
import type { Arena } from "./arena"
import { stepFighter } from "./fighters"
import { stepFoes } from "./foes"
import { stepHurting } from "./hurting"
import type { Numbers } from "./numbers"
import { stepShots } from "./shots"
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
    if (before.down) {
      fighters[id] = before
      continue
    }
    const { fighter, shot } = stepFighter(
      ...([arena, yard.seed, id, before] as const),
      ...([inputOf(inputs, id), now, numbers] as const),
    )
    fighters[id] = fighter
    if (shot) fired[`${id}-${fighter.fired}`] = shot
  }
  const shot = stepShots(arena, { ...yard, shots: fired }, now, numbers)
  const { seed } = yard
  const moved = stepFoes(
    { ...shot, fighters, spits: yard.spits },
    { arena, seed, now, numbers },
  )
  return stepHurting(
    arena,
    { ...yard, fighters, ...shot, ...moved },
    now,
    numbers,
  )
}
