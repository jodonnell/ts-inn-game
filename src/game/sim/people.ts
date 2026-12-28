import {
  NO_ROUNDS,
  roundsOf,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { isArm } from "@/src/outside/town/sim/arming"
import { HITS } from "@/src/outside/town/sim/gives"
import { whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { Kept } from "@/src/outside/town/sim/state"
import type { Street } from "@/src/outside/town/sim/stepStreet"
import type { WholeState } from "./state"

/*
 * What is true of each player on both sides of the front door. What only one side needs is
 * there: where they stand in the inn, or what they do in a fight.
 */

export type Person = Kept &
  Readonly<{
    /** Each is at the inn or in the street on their own. */
    at: "inn" | "street"
    hearts: number
    /**
     * How many of their blue hearts are whole. It is missing for who has none yet. Nothing but the
     * armorer mends one.
     */
    blue?: number
  }>

export type People = Readonly<Record<string, Person>>

/** How many hearts somebody has who is well. */
export const HEARTS = HITS

/** Somebody at the inn, who is well there whatever became of them, with this to fight with. */
export const atInn = (
  arms: Kept["arms"] = [],
  rounds: Rounds = NO_ROUNDS,
  blue?: number,
): Person => ({
  ...{ at: "inn", hearts: HEARTS, arms, rounds },
  ...(blue !== undefined && { blue }),
})

export const allAtInn = (players: readonly string[]): People =>
  Object.fromEntries(players.map((id) => [id, atInn()]))

export const armsIn = (pack: Pack): Kept["arms"] => whatIn(pack).filter(isArm)

const isSame = (one: Person, other: Person) =>
  one.at === other.at &&
  one.hearts === other.hearts &&
  one.blue === other.blue &&
  one.arms.length === other.arms.length &&
  one.arms.every((arm, i) => arm === other.arms[i]) &&
  one.rounds.cartridges === other.rounds.cartridges &&
  one.rounds.shells === other.rounds.shells &&
  one.rounds.nails === other.rounds.nails

/** With all who are in the street as they are there by now. */
export const asInStreet = (
  people: People,
  { yard: { fighters }, night: { packs } }: Street,
): People => {
  const changed = Object.entries(fighters).flatMap(([id, fighter]) => {
    const now: Person = {
      ...{ at: "street", hearts: fighter.hearts },
      ...(fighter.blue && { blue: fighter.blue.left }),
      ...{ arms: armsIn(packs[id] ?? []), rounds: roundsOf(fighter) },
    }
    return isSame(people[id], now) ? [] : [[id, now] as const]
  })
  return changed.length === 0
    ? people
    : { ...people, ...Object.fromEntries(changed) }
}

/** What one has of theirs for each of these, without those of some others. */
export const without = <T>(
  all: Readonly<Record<string, T>>,
  ids: readonly string[],
): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)))

/** Whether somebody isn't at the inn. A fight without a town is one that all are in. */
export const isOut = (
  { yard, town }: Pick<WholeState, "yard" | "town">,
  id: string,
): boolean =>
  town ? town.people[id]?.at === "street" : yard?.fighters[id] !== undefined

/** What the inn has to know of who is out: see `isNight` of bedtime.ts. */
export const elsewhereOf = (
  state: Pick<WholeState, "yard" | "town" | "players">,
): Readonly<{ isUpElsewhere?: true }> =>
  state.players.some(({ id }) => isOut(state, id))
    ? { isUpElsewhere: true }
    : {}
