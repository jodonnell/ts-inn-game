import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Danger, LootId } from "./place"

/*
 * What the street and the inn give each other, all in one place: what is found outside, and
 * what it is good for at home, and what the inn gives for the night.
 */

/** How rare something is: it has a colour by that, and takes the longer to be uncovered. */
export type Rarity = "common" | "uncommon" | "rare" | "odd"

type Found = Readonly<{
  rarity: Rarity
  /** How many places it takes up in a backpack. */
  size: 0 | 1 | 2 | 4
  /** What it is worth in money, by the place it takes up or not. */
  worth: number
  /** How often it lies somewhere, by how good what lies there is. */
  lies: Readonly<Record<Danger, number>>
  /** The inn sells it at once, for what it is worth. All else is kept until it is used. */
  sold?: true
}>

/** From outside to the inn */
export const FOUND: Readonly<Record<LootId, Found>> = {
  /** Hangs in the lobby, and is remarked on. There is only one, which lies in a place of its own. */
  trophy: {
    ...{ rarity: "odd", size: 4, worth: 200 },
    lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
  },
  /** The inn's pot is full of it for a day: see stepSupplies in src/game/sim. */
  food: {
    ...{ rarity: "uncommon", size: 2, worth: 45 },
    lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
  },
  /** The stove in the lobby burns on it for a day. It comes out of a pump. */
  fuel: {
    ...{ rarity: "rare", size: 4, worth: 80 },
    lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
  },
  /** Gets the guest who is hurt well, who pays for it. */
  medicine: {
    ...{ rarity: "rare", size: 1, worth: 90 },
    lies: { 1: 1, 2: 1, 3: 2, 4: 3 },
  },
  /** Bread for a day, once there is a baker, */
  flour: {
    ...{ rarity: "uncommon", size: 2, worth: 70 },
    lies: { 1: 2, 2: 4, 3: 4, 4: 2 },
  },
  /** and coffee with it, for which guests pay more. */
  coffee: {
    ...{ rarity: "rare", size: 1, worth: 50 },
    lies: { 1: 1, 2: 2, 3: 3, 4: 3 },
  },
  /** For whoever is hurt out there, or at home for whoever goes out next: one more heart, */
  bandage: {
    ...{ rarity: "uncommon", size: 1, worth: 30 },
    lies: { 1: 3, 2: 3, 3: 3, 4: 3 },
  },
  /** and more rounds in the pistol. */
  cartridges: {
    ...{ rarity: "uncommon", size: 1, worth: 30 },
    lies: { 1: 1, 2: 2, 3: 4, 4: 4 },
  },
  /** Both are used up by what is made for the night: see WARES. */
  metal: {
    ...{ rarity: "uncommon", size: 2, worth: 30 },
    lies: { 1: 2, 2: 4, 3: 4, 4: 3 },
  },
  wood: {
    ...{ rarity: "common", size: 2, worth: 20 },
    lies: { 1: 5, 2: 5, 3: 3, 4: 1 },
  },
  money: {
    ...{ rarity: "common", size: 1, worth: 25, sold: true },
    lies: { 1: 4, 2: 4, 3: 4, 4: 4 },
  },
  tins: {
    ...{ rarity: "common", size: 1, worth: 12, sold: true },
    lies: { 1: 6, 2: 5, 3: 3, 4: 1 },
  },
  bottle: {
    ...{ rarity: "uncommon", size: 1, worth: 40, sold: true },
    lies: { 1: 1, 2: 2, 3: 4, 4: 4 },
  },
  silver: {
    ...{ rarity: "rare", size: 2, worth: 120, sold: true },
    lies: { 1: 0, 2: 1, 3: 3, 4: 5 },
  },
  painting: {
    ...{ rarity: "odd", size: 4, worth: 280, sold: true },
    lies: { 1: 0, 2: 0, 3: 1, 4: 4 },
  },
  /** To fight with. Whoever has brought one home takes it along on each night, */
  mop: {
    ...{ rarity: "common", size: 1, worth: 8 },
    lies: { 1: 2, 2: 2, 3: 1, 4: 0 },
  },
  nailer: {
    ...{ rarity: "uncommon", size: 2, worth: 45 },
    lies: { 1: 1, 2: 2, 3: 2, 4: 2 },
  },
  shotgun: {
    ...{ rarity: "rare", size: 2, worth: 80 },
    lies: { 1: 0, 2: 1, 3: 2, 4: 3 },
  },
  /** and rounds for them, which are in one's pockets: see ROUNDS. */
  nails: {
    ...{ rarity: "common", size: 0, worth: 4 },
    lies: { 1: 1, 2: 2, 3: 2, 4: 2 },
  },
  shells: {
    ...{ rarity: "uncommon", size: 0, worth: 8 },
    lies: { 1: 1, 2: 1, 3: 2, 4: 3 },
  },
}
/** How many rounds lie there in one. */
export const ROUNDS = { shells: 6, nails: 24 } as const
/** What lies there with a weapon, so that nobody finds one that is of no use. */
export const GOES_WITH: Partial<Record<LootId, LootId>> = {
  ...{ shotgun: "shells", nailer: "nails" },
}
export const LOOT = Object.keys(FOUND) as readonly LootId[]

/** How many places all this takes up. */
export const takenUp = (all: readonly LootId[]): number =>
  all.reduce((sum, each) => sum + FOUND[each].size, 0)

/** What is worth most for the place it takes up is first. */
export const byWorth = (one: LootId, other: LootId): number =>
  worthByPlace(other) - worthByPlace(one)
const worthByPlace = (each: LootId) =>
  // What takes up no place comes first.
  FOUND[each].size === 0 ? 1000 : FOUND[each].worth / FOUND[each].size

/** What the kitchen makes for whoever goes out. It lasts for one night. */
export const MEALS = {
  soup: { hearts: 1 },
  pancakes: { speed: 90 },
} as const
export type MealId = keyof typeof MEALS

/** What guests' money buys, once and for everybody, with some of what was brought home. */
export const WARES = {
  magazine: { price: 60, needs: { wood: 0, metal: 1 }, rounds: 4 },
  backpack: { price: 60, needs: { wood: 1, metal: 0 }, places: 4 },
} as const
export type WareId = keyof typeof WARES

/** How much a backpack holds without any of that. */
const PLACES = 8

export const placesIn = (owns: readonly WareId[]) =>
  PLACES + (owns.includes("backpack") ? WARES.backpack.places : 0)

/** What was found that helps whoever goes out next. Each takes one along, and it is used up. */
export const KITS = {
  bandage: { hearts: 1, rounds: 0 },
  cartridges: { hearts: 0, rounds: 3 },
} as const
export type KitId = keyof typeof KITS
export const KIT_IDS = Object.keys(KITS) as readonly KitId[]

const sumOf = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0)

/** What somebody goes out with who has eaten that, and takes this, in an inn that has bought these. */
export const gearFor = (
  meals: readonly MealId[],
  owns: readonly WareId[],
  kits: readonly KitId[] = [],
): Readonly<{ hearts: number; speed: number; rounds: number }> => ({
  hearts:
    YARD.fighter.hearts +
    (meals.includes("soup") ? MEALS.soup.hearts : 0) +
    sumOf(kits.map((kit) => KITS[kit].hearts)),
  speed:
    YARD.fighter.speed +
    (meals.includes("pancakes") ? MEALS.pancakes.speed : 0),
  rounds:
    YARD.pistol.rounds +
    (owns.includes("magazine") ? WARES.magazine.rounds : 0) +
    sumOf(kits.map((kit) => KITS[kit].rounds)),
})

/** What the baker makes of one sack of flour, and what a guest pays for a loaf, and with coffee. */
export const BREAD = { loaves: 4, price: 18, withCoffee: 32 } as const

/** The guest who was hurt is up again so many days after their medicine, and pays so much. */
export const RECOVERY = { days: 2, pays: 90 } as const
