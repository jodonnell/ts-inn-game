import type { Fighter } from "../yard/state"

/*
 * What somebody has found to fight with, as a plain thing: it can be taken out of a player,
 * lie in a bag for a night, and be given back whole. The pistol is no part of it, as it is
 * always there: see docs/raid.md.
 */

/** Weapons that are found out there. */
export type FoundId = "shotgun" | "nailer" | "mop"

/** A weapon, and the rounds that are in it. */
export type Arm = Readonly<{ kind: FoundId; loaded: number }>

export type Kit = Readonly<{
  /** Each kind once at most. */
  arms: readonly Arm[]
  /** Rounds that are in no weapon: for the shotgun, and for the nail gun. */
  shells: number
  nails: number
  bandages: number
}>
export const NO_KIT: Kit = { arms: [], shells: 0, nails: 0, bandages: 0 }

/** What they have found, and what of it is in their hands. */
export type Gear = Readonly<{
  kit: Kit
  /** The one in hand beside the pistol. All others are in the backpack. */
  second?: FoundId
  /** They hold that one now, and not the pistol. */
  isOut?: true
}>

/** More of anything than one can ever have. */
export const MOST_ROUNDS = 999

/** What kind of rounds each takes, if any. */
export const TAKES = {
  shotgun: "shells",
  nailer: "nails",
  mop: null,
} as const satisfies Readonly<Record<FoundId, "shells" | "nails" | null>>

type Geared = Pick<Fighter, "found">

/** All that somebody has found, to keep or to put elsewhere. */
export const kitOf = ({ found }: Geared): Kit => found?.kit ?? NO_KIT

export const isEmpty = ({ arms, shells, nails, bandages }: Kit) =>
  arms.length === 0 && shells + nails + bandages === 0

/** Two of them as one. Of a weapon that is in both, only the rounds are added. */
export const added = (one: Kit, other: Kit): Kit => {
  const more = { shells: other.shells, nails: other.nails }
  const arms = [...one.arms]
  for (const arm of other.arms) {
    const takes = TAKES[arm.kind]
    if (!arms.some(({ kind }) => kind === arm.kind)) arms.push(arm)
    else if (takes) more[takes] += arm.loaded
  }
  const sum = (each: number, by: number) => Math.min(MOST_ROUNDS, each + by)
  return {
    arms,
    shells: sum(one.shells, more.shells),
    nails: sum(one.nails, more.nails),
    bandages: sum(one.bandages, other.bandages),
  }
}

/** Somebody who has this too now. */
export const withKit = <T extends Geared>(fighter: T, kit: Kit): T => {
  if (isEmpty(kit)) return fighter
  const { found } = fighter
  const all = added(kitOf(fighter), kit)
  const second = found?.second ?? all.arms.at(0)?.kind
  return {
    ...fighter,
    found: { ...found, kit: all, ...(second && { second }) },
  }
}

/** Somebody who has nothing left but the pistol. */
export const withoutKit = <T extends Geared>(fighter: T): T => {
  const { found: _, ...rest } = fighter
  void _
  return rest as T
}
