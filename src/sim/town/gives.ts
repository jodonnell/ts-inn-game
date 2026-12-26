import { YARD } from "../yard/numbers"
import type { Danger, LootId } from "./place"

/*
 * What the street and the inn give each other, all in one place: what is found outside, and
 * what it is good for at home, and what the inn gives for the night.
 */

type Found = Readonly<{
  /** Of what is more than fits into a backpack, the best stays in it. */
  worth: number
  /** How often it lies somewhere, by how good what lies there is. */
  lies: Readonly<Record<Danger, number>>
  /** What the inn gets for each at once, in money. All else is kept there until it is used. */
  money?: number
}>

/** From outside to the inn */
export const FOUND: Readonly<Record<LootId, Found>> = {
  /** Hangs in the lobby, and is remarked on. */
  trophy: { worth: 9, lies: { 1: 0, 2: 0, 3: 0, 4: 0 } },
  /** Gets the guest who is hurt well. */
  medicine: { worth: 8, lies: { 1: 1, 2: 1, 3: 2, 4: 3 } },
  /** Bread for a day, once there is a baker. */
  flour: { worth: 6, lies: { 1: 1, 2: 3, 3: 3, 4: 2 } },
  /** Sold in the bar. */
  bottle: { worth: 5, lies: { 1: 1, 2: 2, 3: 3, 4: 5 }, money: 40 },
  money: { worth: 4, lies: { 1: 3, 2: 3, 3: 4, 4: 6 }, money: 25 },
  /** Both are used up by what is bought for the night: see WARES. */
  metal: { worth: 3, lies: { 1: 2, 2: 3, 3: 4, 4: 4 } },
  wood: { worth: 2, lies: { 1: 4, 2: 4, 3: 3, 4: 1 } },
}
export const LOOT = Object.keys(FOUND) as readonly LootId[]

/** What the kitchen makes for whoever goes out. It lasts for one night. */
export const MEALS = {
  soup: { hearts: 1 },
  pancakes: { speed: 90 },
} as const
export type MealId = keyof typeof MEALS

/** What guests' money buys, once and for everybody, with some of what was brought home. */
export const WARES = {
  magazine: { price: 60, needs: { wood: 0, metal: 1 }, rounds: 4 },
  backpack: { price: 60, needs: { wood: 1, metal: 0 }, places: 3 },
} as const
export type WareId = keyof typeof WARES

/** How much a backpack holds without any of that. */
const PLACES = 5

export const placesIn = (owns: readonly WareId[]) =>
  PLACES + (owns.includes("backpack") ? WARES.backpack.places : 0)

/** What somebody goes out with who has eaten that, in an inn that has bought this. */
export const gearFor = (
  meals: readonly MealId[],
  owns: readonly WareId[],
): Readonly<{ hearts: number; speed: number; rounds: number }> => ({
  hearts:
    YARD.fighter.hearts + (meals.includes("soup") ? MEALS.soup.hearts : 0),
  speed:
    YARD.fighter.speed +
    (meals.includes("pancakes") ? MEALS.pancakes.speed : 0),
  rounds:
    YARD.pistol.rounds +
    (owns.includes("magazine") ? WARES.magazine.rounds : 0),
})

/** What the baker makes of one sack of flour, and what a guest pays for a loaf. */
export const BREAD = { loaves: 4, price: 18 } as const

/** The guest who was hurt is up again so many days after their medicine, and pays so much. */
export const RECOVERY = { days: 2, pays: 90 } as const
