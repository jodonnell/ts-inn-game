import { fightingOf, type FightingInputs } from "./input"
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

/** What those who are after players do in a step. */
type Moves = (
  yard: Pick<Yard, "foes" | "fighters" | "spits" | "burst">,
  around: Parameters<typeof stepFoes>[1],
) => Pick<Yard, "foes" | "spits"> & Partial<Pick<Yard, "burst">>

/** One step in an arena, from the state of the game at `step` on. */
export const stepIn = (
  arena: Arena,
  yard: Yard,
  step: number,
  inputs: FightingInputs,
  numbers: Numbers,
  /** What those who are after them do. */
  moves: Moves = stepFoes,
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
    const { fighter, shot, more } = stepFighter(
      ...([arena, yard.seed, id, before] as const),
      ...([fightingOf(inputs, id), now, numbers] as const),
    )
    fighters[id] = fighter
    if (shot) fired[`${id}-${fighter.fired}`] = shot
    more?.forEach((each, i) => {
      fired[`${id}-${fighter.fired}-${i}`] = each
    })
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
