import { arenaOf } from "@/src/sim/yard/arena"
import { chance } from "@/src/sim/yard/chance"
import { YARD } from "@/src/sim/yard/numbers"
import type { Yard } from "@/src/sim/yard/state"
import { canHelp } from "@/src/sim/yard/waves"
import { LINES, type LineKind } from "./yardWords"

/* What is to be shown over a fight, worked out from its state. */

export type YardHudState = Readonly<{
  hearts: number
  most: number
  rounds: number
  isLoading: boolean
  isDown: boolean
  /** The other player, for as long as they are there. */
  friend: Readonly<{ hearts: number; isDown: boolean }> | null
  /** Which wave comes in the breath before it, counted from 1. */
  coming: number | "last" | null
  over: "lost" | "won" | null
  /** A press starts it again now. */
  canStart: boolean
  /** Somebody lies beside them. */
  canHelp: boolean
  /** How much the last guest still takes, from 1 to 0. */
  last: number | null
  /** They are new here: what the keys do is of use. */
  isNew: boolean
}>

/** So near the last one is close at hand in a town, in units. */
const NEAR = 13 * 3200
const percent = (share: number) => share / 100

export const yardHudOf = (
  yard: Yard,
  now: number,
  id: string,
): YardHudState | null => {
  const own = yard.fighters[id]
  if (!own) return null
  const { phase, wave } = yard
  const other = Object.entries(yard.fighters).find(
    ([each, { away }]) => each !== id && !away,
  )?.[1]
  const isOver = phase.kind === "lost" || phase.kind === "won"
  // In a town they stand somewhere far away for most of the time.
  const last = Object.values(yard.foes).find(
    ({ kind, x, y }) =>
      kind === "last" &&
      (!yard.stroll || Math.hypot(x - own.x, y - own.y) < NEAR),
  )
  const most =
    YARD.foes.last.left * (yard.many > 1 ? percent(YARD.waves.forTwo) : 1)
  const isLastWave = wave === arenaOf(yard.arena).waves.length - 1
  return {
    ...{ hearts: own.hearts, most: YARD.fighter.hearts, rounds: own.rounds },
    ...{ isLoading: own.loads !== undefined, isDown: Boolean(own.down) },
    friend: other
      ? { hearts: other.hearts, isDown: Boolean(other.down) }
      : null,
    coming: phase.kind !== "breath" ? null : isLastWave ? "last" : wave + 1,
    over: phase.kind === "lost" || phase.kind === "won" ? phase.kind : null,
    canStart: isOver && now - phase.since >= YARD.startsAfter,
    canHelp: canHelp(yard, id, YARD),
    last: last ? last.left / most : null,
    isNew: wave === 0 && !isOver && (!yard.stroll || now - phase.since < 300),
  }
}

export type Saying = Readonly<{ id: string; kind: LineKind; line: number }>

/** So many mumble at once, and so many shout. */
export const MOST_SAYING = 3
const MOST_SHOUTING = 2
/** For how long each says a thing, in steps, and how many of a hundred do. */
const SAYS = { steps: 56, share: 30 }

/** Who says what. It follows from the state, so that both players read the same. */
export const sayingIn = (yard: Yard, now: number): readonly Saying[] => {
  const slot = Math.floor(now / SAYS.steps)
  const mumbling: Saying[] = []
  const shouting: Saying[] = []
  const pick = (id: string, kind: LineKind, when: number): Saying => ({
    ...{ id, kind },
    line: chance(yard.seed, `${id} line`, when, LINES.en[kind].length),
  })
  for (const id in yard.foes) {
    const { kind, does, since } = yard.foes[id]
    if (does === "warns" && kind === "runner") {
      if (shouting.length < MOST_SHOUTING)
        shouting.push(pick(id, "shout", since))
    } else if (
      mumbling.length < MOST_SAYING &&
      does !== "comes" &&
      chance(yard.seed, `${id} says`, slot, 100) < SAYS.share
    )
      mumbling.push(pick(id, kind, slot))
  }
  return [...shouting, ...mumbling]
}
