import { wavesIn } from "@/src/outside/combat/sim/yard/arena"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { Point } from "@/src/shared/sim/places"
import { isHunter, isUnaware } from "@/src/outside/combat/sim/raid/moods"
import type { Blue, Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import { LINES, type LineKind } from "./yardWords"

/* What is to be shown over a fight, worked out from its state. */

export type YardHudState = Readonly<{
  hearts: number
  most: number
  /** Those that go first, for who has any. */
  blue?: Blue
  rounds: number
  mostRounds: number
  isLoading: boolean
  /** They lie there, and somebody can get them up again. */
  canGetUp: boolean
  /** The other player, for as long as they are there. */
  friend: Readonly<{
    hearts: number
    most: number
    blue?: Blue
    isDown: boolean
  }> | null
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

/** So near is who can be seen, or nearly, in units. */
const NEAR = 12 * 3200

/** Whether somebody is near enough to be of interest. In the yard, all are. */
const isNear = (yard: Yard, foe: Point, id: string | undefined): boolean => {
  const own = id === undefined ? undefined : yard.fighters[id]
  return yard.arena === "front" || !own || farBetween(own, foe) < NEAR
}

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
  const last = Object.values(yard.foes).find(
    (foe) => foe.kind === "last" && !isUnaware(foe) && isNear(yard, foe, id),
  )
  const most =
    YARD.foes.last.left * (yard.many > 1 ? percent(YARD.waves.forTwo) : 1)
  const isLastWave = wave === wavesIn(yard.arena) - 1
  return {
    ...{ hearts: own.hearts, rounds: own.rounds },
    most: own.gear?.hearts ?? YARD.fighter.hearts,
    ...(own.blue && { blue: own.blue }),
    mostRounds: own.gear?.rounds ?? YARD.pistol.rounds,
    isLoading: own.loads !== undefined,
    canGetUp: own.down !== undefined && !own.down.isForGood,
    friend: other
      ? {
          hearts: other.hearts,
          most: other.gear?.hearts ?? YARD.fighter.hearts,
          ...(other.blue && { blue: other.blue }),
          isDown: Boolean(other.down),
        }
      : null,
    coming: phase.kind !== "breath" ? null : isLastWave ? "last" : wave + 1,
    over: phase.kind === "lost" || phase.kind === "won" ? phase.kind : null,
    canStart:
      isOver &&
      yard.arena !== "street" &&
      now - phase.since >= YARD.startsAfter,
    canHelp: canHelp(yard, id, YARD),
    last: last ? last.left / most : null,
    // The street tells of its own keys.
    isNew:
      wave === 0 &&
      !isOver &&
      yard.arena !== "street" &&
      (!yard.stroll || now - phase.since < 300),
  }
}

export type Saying = Readonly<{ id: string; kind: LineKind; line: number }>

/** So many mumble at once, and so many shout. */
export const MOST_SAYING = 3
const MOST_SHOUTING = 2
/** For how long each says a thing, in steps, and how many of a hundred do. */
const SAYS = { steps: 56, share: 30 }

/** Who says what. It follows from the state, so that both players read the same. */
export const sayingIn = (
  yard: Yard,
  now: number,
  /** Who hears it. */
  heardBy?: string,
): readonly Saying[] => {
  const slot = Math.floor(now / SAYS.steps)
  const mumbling: Saying[] = []
  const shouting: Saying[] = []
  const pick = (id: string, kind: LineKind, when: number): Saying => ({
    ...{ id, kind },
    line: chance(yard.seed, `${id} line`, when, LINES.en[kind].length),
  })
  for (const id in yard.foes) {
    const { kind, does, since } = yard.foes[id]
    if (!isNear(yard, yard.foes[id], heardBy) || isHunter(kind)) continue
    if (kind === "caller" && does === "runs")
      shouting.push(pick(id, "calls", since))
    else if (does === "warns" && kind === "runner") {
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
