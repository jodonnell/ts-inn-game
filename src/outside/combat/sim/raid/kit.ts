import type { Fighter } from "../yard/state"
import { numbersOf, type Weapon } from "./weapons"

/*
 * What somebody has to fight with besides the pistol and the knife, which are always there. Weapons and
 * bandages are things in their backpack, and this goes by that. Only the rounds are kept here:
 * those are in their pockets, and take up no room. See docs/raid.md.
 */

/** Weapons that are found out there. */
export type FoundId = "shotgun" | "nailer"
/** All that can be in somebody's hands. */
export type Held = "pistol" | "knife" | FoundId

/** A weapon and the rounds that are in it. */
export type Arm = Readonly<{ kind: FoundId; loaded: number }>

/** For the pistol, for the shotgun, and for the nail gun */
export type Rounds = Readonly<{
  cartridges: number
  shells: number
  nails: number
}>
export const NO_ROUNDS: Rounds = { cartridges: 0, shells: 0, nails: 0 }
export const hasRounds = ({ cartridges, shells, nails }: Rounds) =>
  cartridges + shells + nails > 0

/** With the rounds that are in no weapon. */
export type Kit = Rounds &
  Readonly<{
    /** Each kind once at most. */
    arms: readonly Arm[]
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

const NO_KIT: Kit = { arms: [], ...NO_ROUNDS, bandages: 0 }

/** All that somebody has to fight with besides the pistol. */
export const kitOf = ({ found }: Geared): Kit => found?.kit ?? NO_KIT

/** The numbers of what is in their hands. */
export const weaponOf = (fighter: Geared): Weapon => numbersOf(inHand(fighter))

/** All of their rounds as loose ones, with those that are in weapons. */
export const roundsOf = (fighter: Geared & Pick<Fighter, "rounds">): Rounds => {
  const { arms, cartridges, shells, nails } = kitOf(fighter)
  const all = { cartridges: cartridges + fighter.rounds, shells, nails }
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
    cartridges: Math.min(MOST_ROUNDS, kit.cartridges + more.cartridges),
    shells: Math.min(MOST_ROUNDS, all.shells + more.shells),
    nails: Math.min(MOST_ROUNDS, all.nails + more.nails),
  }
  const armed = arms.map((kind): Arm => {
    const takes = TAKES[kind]
    const was = kit.arms.find((arm) => arm.kind === kind)
    const { holds } = numbersOf(kind)
    const loaded = was ? was.loaded : Math.min(holds, loose[takes])
    loose[takes] -= loaded
    return { kind, loaded }
  })
  const { found, loads, ...others } = fighter
  const isThere = (what?: Held) =>
    what !== undefined &&
    (!isFoundId(what) || armed.some(({ kind }) => kind === what))
  const hand = isThere(found?.hand) ? found?.hand : undefined
  const last = isThere(found?.last) ? found?.last : undefined
  const second = isThere(found?.second) ? found?.second : armed.at(0)?.kind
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
