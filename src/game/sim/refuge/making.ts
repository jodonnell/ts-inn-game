import { MADE_ROUNDS, PLACES } from "@/src/outside/town/sim/gives"
import type { Bag, Refuge, Thing } from "./state"

/*
 * What can be made at the workbench of the diner, of what lies about there and what was
 * brought home: scrap and wood. Each takes another mix of them. None takes what keeps somebody alive:
 * medicine, food, and what the machine runs on are for those who live there. Scrap may still be
 * asked for by the mechanic and wood by the cook, so one has to choose.
 */

/** What stays once it is made, and can be made better, */
export const LASTING = ["frame", "vest", "boots", "aerial"] as const
export type LastingId = (typeof LASTING)[number]
/** and what is used up. */
export type MakeId = LastingId | "rounds" | "smoke"

export type Made = Readonly<{
  /** Each once for every level of it. */
  owns: readonly LastingId[]
  /** So many plates of the vest are broken by hits, until they are mended. */
  torn?: number
  /** Rounds for the pistol, until somebody takes them along. */
  rounds: number
  /** What can be thrown down out there, to get away in: see spotter/smoke.ts. */
  smokes: number
}>
export const NONE_MADE: Made = { owns: [], rounds: 0, smokes: 0 }
/** Nobody carries more of them. */
export const MOST_SMOKES = 3

type Recipe = Readonly<{
  /** What each level takes, or each time where there are none. */
  of: readonly [Partial<Bag>, ...Partial<Bag>[]]
  /** Whom it is for: who walks, the drone, or whoever goes out next. */
  helps: "walker" | "drone" | "trip"
}>
export const MAKES: Readonly<Record<MakeId, Recipe>> = {
  /** For the backpack, which holds more on it. */
  frame: { of: [{ wood: 2 }, { wood: 3, metal: 2 }], helps: "walker" },
  /** Plates: one takes a hit more with each. */
  vest: { of: [{ metal: 2 }, { metal: 3 }], helps: "walker" },
  /** Better soles, and nails in them: one is faster. */
  boots: {
    of: [
      { wood: 1, metal: 1 },
      { wood: 2, metal: 2 },
    ],
    helps: "walker",
  },
  /** A longer pole for it, and the drone goes higher. Then a cage, and it is sooner back up. */
  aerial: { of: [{ wood: 1 }, { wood: 1, metal: 2 }], helps: "drone" },
  /** As many of one piece of scrap as anywhere else */
  rounds: { of: [{ metal: 1 }], helps: "trip" },
  /** Damp shavings in a tin, with something that burns badly */
  smoke: { of: [{ wood: 2, metal: 1 }], helps: "trip" },
}
/** What it takes to mend a plate of the vest. */
const MENDS: Partial<Bag> = { metal: 1 }
export const MAKE_IDS = Object.keys(MAKES) as readonly MakeId[]
export const isMakeId = (what: string): what is MakeId =>
  Object.hasOwn(MAKES, what)
const isLasting = (id: MakeId): id is LastingId =>
  LASTING.some((each) => each === id)

/** What there is of it on the first day: enough for some two or three of them, and for nobody's needs. */
export const LIES_ABOUT = { metal: 1, wood: 2 } as const

/** How often that was made, of what stays. */
export const levelOf = (
  { made }: Pick<Refuge, "made">,
  id: LastingId,
): number => made.owns.filter((each) => each === id).length

/** So many plates of the vest are broken. */
export const tornOf = ({ made }: Pick<Refuge, "made">): number => made.torn ?? 0
/** As it is after so many hits: the vest takes them first. */
export const tornBy = (made: Made, hits: number): Made => {
  const torn = Math.min(levelOf({ made }, "vest"), tornOf({ made }) + hits)
  return torn > 0 ? { ...made, torn } : made
}

/** What it takes to make it now, or null at its last level. A broken vest is mended first. */
export const recipeFor = (
  refuge: Pick<Refuge, "made">,
  id: MakeId,
): Partial<Bag> | null =>
  id === "vest" && tornOf(refuge) > 0
    ? MENDS
    : (MAKES[id].of[isLasting(id) ? levelOf(refuge, id) : 0] ?? null)

/** What can still be made, also with too little for it. */
export const makesLeft = (
  refuge: Pick<Refuge, "made" | "phase">,
): readonly MakeId[] =>
  refuge.phase === "leaving" || refuge.phase === "evening"
    ? MAKE_IDS.filter((id) => recipeFor(refuge, id))
    : []

const costsOf = (of: Partial<Bag>) =>
  Object.entries(of) as readonly (readonly [Thing, number])[]

/** Whether there is all that it takes, and room for it. */
export const canMake = (
  { bag, made }: Pick<Refuge, "bag" | "made">,
  id: MakeId,
): boolean => {
  const of = recipeFor({ made }, id)
  const { gives, most } = MADE_ROUNDS.cartridges
  if (!of || (id === "rounds" && made.rounds + gives > most)) return false
  if (id === "smoke" && made.smokes >= MOST_SMOKES) return false
  return costsOf(of).every(([what, many]) => bag[what] >= many)
}

/** With that made, or the very same if it can't be. */
export const withMade = (refuge: Refuge, id: MakeId): Refuge => {
  const { bag, made } = refuge
  if (!canMake(refuge, id)) return refuge
  const left = { ...bag }
  for (const [what, many] of costsOf(recipeFor(refuge, id)!)) left[what] -= many
  if (id === "vest" && tornOf(refuge) > 0) {
    const { torn = 0, ...whole } = made
    return {
      ...{ ...refuge, bag: left },
      made: torn > 1 ? { ...whole, torn: torn - 1 } : whole,
    }
  }
  return {
    ...{ ...refuge, bag: left },
    made: isLasting(id)
      ? { ...made, owns: [...made.owns, id] }
      : id === "smoke"
        ? { ...made, smokes: made.smokes + 1 }
        : { ...made, rounds: made.rounds + MADE_ROUNDS.cartridges.gives },
  }
}

/** How much the backpack holds. */
export const placesWith = (refuge: Pick<Refuge, "made">): number =>
  ([PLACES.usual, PLACES.more, PLACES.most] as const)[
    levelOf(refuge, "frame")
  ] ?? PLACES.most

/** How much faster one is with each level of the boots. */
const FASTER = 0.06
export const speedWith = (
  refuge: Pick<Refuge, "made">,
  speed: number,
): number => Math.round(speed * (1 + FASTER * levelOf(refuge, "boots")))
