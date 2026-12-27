import type { Fighter } from "../yard/state"
import { RAID } from "./numbers"

/*
 * What somebody has to fight with besides the pistol and the knife, which are always there. Weapons and
 * bandages are things in their backpack, and this goes by that. Only the rounds are kept here:
 * those are in their pockets, and take up no room. See docs/raid.md.
 */

/** Weapons that are found out there. */
export type FoundId = "shotgun" | "nailer"
/** All that can be in somebody's hands. */
export type Held = "pistol" | "knife" | FoundId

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
  /** What is in their hands, if it isn't the pistol, */
  hand?: Exclude<Held, "pistol">
  /** and what was there before, if anything. */
  last?: Held
  /** Of what they have found, what they take in hand first. */
  second?: FoundId
}>

/** More of anything than one can ever have. */
export const MOST_ROUNDS = 999

/** What kind of rounds each takes. */
export const TAKES = {
  shotgun: "shells",
  nailer: "nails",
} as const satisfies Readonly<Record<FoundId, keyof Rounds>>
export const isFoundId = (what: string): what is FoundId =>
  Object.hasOwn(TAKES, what)

type Geared = Pick<Fighter, "found">

/** What is in their hands. */
export const inHand = ({ found }: Geared): Held => found?.hand ?? "pistol"

const NO_KIT: Kit = { arms: [], shells: 0, nails: 0, bandages: 0 }

/** All that somebody has to fight with besides the pistol. */
export const kitOf = ({ found }: Geared): Kit => found?.kit ?? NO_KIT

/** All of their rounds as loose ones, with those that are in weapons. */
export const roundsOf = (fighter: Geared): Rounds => {
  const { arms, shells, nails } = kitOf(fighter)
  const all = { shells, nails }
  for (const { kind, loaded } of arms) all[TAKES[kind]] += loaded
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
export const outfitted = (
  fighter: Fighter,
  { arms, bandages }: Packed,
  more: Rounds = NO_ROUNDS,
): Fighter => {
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
    const was = kit.arms.find((arm) => arm.kind === kind)
    const { holds } = RAID.arms[kind]
    const loaded = was ? was.loaded : Math.min(holds, loose[takes])
    loose[takes] -= loaded
    return { kind, loaded }
  })
  const { found, loads, ...others } = fighter
  const isThere = (what?: Held) =>
    what !== undefined && (!isFoundId(what) || arms.includes(what))
  const hand = isThere(found?.hand) ? found?.hand : undefined
  const last = isThere(found?.last) ? found?.last : undefined
  const second = isThere(found?.second) ? found?.second : arms.at(0)
  return {
    ...others,
    // Nobody goes on loading what is gone.
    ...(loads !== undefined && hand === found?.hand && { loads }),
    found: {
      kit: { arms: armed, ...loose, bandages },
      ...(hand && { hand }),
      ...(last && { last }),
      ...(second && { second }),
    },
  }
}
