import type { Fighter } from "../yard/state"
import { numbersOf, type Weapon } from "./betters"

/*
 * What somebody has to fight with besides the pistol and the knife, which are always there. Weapons and
 * bandages are things in their backpack, and this goes by that. Only the rounds are kept here:
 * those are in their pockets, and take up no room. See docs/raid.md.
 */

/** Weapons that are found out there. */
export type FoundId = "shotgun" | "nailer"
/** All that can be in somebody's hands. */
export type Held = "pistol" | "knife" | FoundId

/**
 * One of them as it lies in a backpack or a chest: "nailer", or "nailer2" once it was bettered
 * by two steps. So what was made of it goes wherever it goes.
 */
export type GunId = FoundId | `${FoundId}${1 | 2 | 3}`

/** A weapon, the rounds that are in it, and how many steps it was bettered by, if any. */
export type Arm = Readonly<{ kind: FoundId; loaded: number; steps?: number }>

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

const GUN = /^([a-z]+)([1-3])?$/
/** What kind a weapon is, and how many steps it was bettered by, or null if it is none. */
export const gunOf = (
  what: string,
): Readonly<{ kind: FoundId; steps: number }> | null => {
  const [, kind, steps = 0] = GUN.exec(what) ?? []
  return kind && isFoundId(kind) ? { kind, steps: Number(steps) } : null
}
export const isGun = (what: string): what is GunId => gunOf(what) !== null
/** The same weapon, bettered by so many steps. */
export const gunWith = (kind: FoundId, steps: number): GunId =>
  steps > 0 ? (`${kind}${steps}` as GunId) : kind

type Geared = Pick<Fighter, "found">

/** What is in their hands. */
export const inHand = ({ found }: Geared): Held => found?.hand ?? "pistol"

const NO_KIT: Kit = { arms: [], ...NO_ROUNDS, bandages: 0 }

/** All that somebody has to fight with besides the pistol. */
export const kitOf = ({ found }: Geared): Kit => found?.kit ?? NO_KIT

/** How many steps what they have of this is better by. */
export const stepsOf = (
  fighter: Pick<Fighter, "found" | "gear">,
  held: Held = inHand(fighter),
): number =>
  (isFoundId(held)
    ? kitOf(fighter).arms.find(({ kind }) => kind === held)?.steps
    : fighter.gear?.[held]) ?? 0

/** The numbers of what is in their hands, as good as theirs is. */
export const weaponOf = (fighter: Pick<Fighter, "found" | "gear">): Weapon =>
  numbersOf(inHand(fighter), stepsOf(fighter))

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
  arms: readonly GunId[]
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
    kit.arms.every(({ kind, steps = 0 }) => arms.includes(gunWith(kind, steps)))
  if (isSame && !hasRounds(more)) return fighter
  const all = roundsOf(fighter)
  const loose = {
    cartridges: Math.min(MOST_ROUNDS, kit.cartridges + more.cartridges),
    shells: Math.min(MOST_ROUNDS, all.shells + more.shells),
    nails: Math.min(MOST_ROUNDS, all.nails + more.nails),
  }
  const armed = arms.map((gun): Arm => {
    const { kind, steps } = gunOf(gun)!
    const takes = TAKES[kind]
    const was = kit.arms.find(
      (arm) => arm.kind === kind && (arm.steps ?? 0) === steps,
    )
    const { holds } = numbersOf(kind, steps)
    const loaded = was ? was.loaded : Math.min(holds, loose[takes])
    loose[takes] -= loaded
    return { kind, loaded, ...(steps > 0 && { steps }) }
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
