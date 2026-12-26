import type { Fighter } from "../yard/state"
import { RAID } from "./numbers"

/*
 * What somebody has to fight with besides the pistol, which is always there. Weapons and
 * bandages are things in their backpack, and this goes by that. Only the rounds are kept here:
 * those are in their pockets, and take up no room. See docs/raid.md.
 */

/** Weapons that are found out there. */
export type FoundId = "shotgun" | "nailer" | "mop"

/** A weapon, and the rounds that are in it. */
export type Arm = Readonly<{ kind: FoundId; loaded: number }>

/** For the shotgun, and for the nail gun */
export type Rounds = Readonly<{ shells: number; nails: number }>
export const NO_ROUNDS: Rounds = { shells: 0, nails: 0 }
export const hasRounds = ({ shells, nails }: Rounds) => shells + nails > 0

export type Kit = Readonly<{
  /** Each kind once at most. */
  arms: readonly Arm[]
  /** Rounds that are in no weapon: for the shotgun, and for the nail gun. */
  shells: number
  nails: number
  bandages: number
}>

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

const NO_KIT: Kit = { arms: [], shells: 0, nails: 0, bandages: 0 }

/** All that somebody has to fight with besides the pistol. */
export const kitOf = ({ found }: Geared): Kit => found?.kit ?? NO_KIT

/** All of their rounds as loose ones, with those that are in weapons. */
export const roundsOf = (fighter: Geared): Rounds => {
  const { arms, shells, nails } = kitOf(fighter)
  const all = { shells, nails }
  for (const { kind, loaded } of arms) {
    const takes = TAKES[kind]
    if (takes) all[takes] += loaded
  }
  return all
}

/** What of a backpack is to fight with. */
type Packed = Readonly<{
  /** Each kind once at most. */
  arms: readonly FoundId[]
  bandages: number
}>

/**
 * Somebody with just this at hand, and with these rounds more. What is new is loaded, as far
 * as there are rounds for it, and what was in a weapon that is gone stays with them.
 */
export const outfitted = <T extends Geared>(
  fighter: T,
  { arms, bandages }: Packed,
  more: Rounds = NO_ROUNDS,
): T => {
  const kit = kitOf(fighter)
  const isSame =
    kit.bandages === bandages &&
    kit.arms.length === arms.length &&
    kit.arms.every(({ kind }) => arms.includes(kind))
  if (isSame && !hasRounds(more)) return fighter
  const all = roundsOf(fighter)
  const loose = {
    shells: Math.min(MOST_ROUNDS, all.shells + more.shells),
    nails: Math.min(MOST_ROUNDS, all.nails + more.nails),
  }
  const armed = arms.map((kind): Arm => {
    const takes = TAKES[kind]
    if (!takes) return { kind, loaded: 0 }
    const was = kit.arms.find((arm) => arm.kind === kind)
    const { holds } = RAID.arms[takes === "shells" ? "shotgun" : "nailer"]
    const loaded = was ? was.loaded : Math.min(holds, loose[takes])
    loose[takes] -= loaded
    return { kind, loaded }
  })
  const { found } = fighter
  const stays = found?.second !== undefined && arms.includes(found.second)
  const second = stays ? found.second : arms.at(0)
  return {
    ...fighter,
    found: {
      kit: { arms: armed, ...loose, bandages },
      ...(second && { second }),
      ...(stays && found.isOut && { isOut: true }),
    },
  }
}
