import { inputOf, type Inputs } from "../input"
import type { Arena } from "./arena"
import { stepFighter } from "./fighters"
import { stepFoes } from "./foes"
import { stepHurting } from "./hurting"
import type { Numbers } from "./numbers"
import { stepShots } from "./shots"
import type { Fighter, Shot, Yard } from "./state"
import { stepHelp, stepWaves } from "./waves"

/** The same fighter, with whether anybody plays them now. */
const withAway = (fighter: Fighter, isAway: boolean): Fighter => {
  if (isAway === (fighter.away === true)) return fighter
  const { away: _, ...rest } = fighter
  void _
  return isAway ? { ...rest, away: true } : rest
}

/** One step in an arena, from the state of the game at `step` on. */
export const stepIn = (
  arena: Arena,
  yard: Yard,
  step: number,
  inputs: Inputs,
  numbers: Numbers,
  /** What those who are after them do. */
  moves = stepFoes,
): Yard => {
  const now = step + 1
  const fighters: Record<string, Fighter> = {}
  const fired: Record<string, Shot> = { ...yard.shots }
  for (const [id, was] of Object.entries(yard.fighters)) {
    const before = withAway(was, inputs[id]?.away !== undefined)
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
  const moved = moves(
    { ...shot, fighters, spits: yard.spits },
    { arena, seed, now, numbers },
  )
  const hurt = stepHurting(
    arena,
    { ...yard, fighters, ...shot, ...moved },
    now,
    numbers,
  )
  const helped = stepHelp(hurt.fighters, inputs, now, numbers)
  return stepWaves(arena, { ...hurt, fighters: helped }, inputs, now, numbers)
}
