import type { FoundId } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Fighter } from "@/src/outside/combat/sim/yard/state"
import { NIGHT } from "./numbers"
import type { Danger, LootId, Spot, TownMap } from "./place"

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
  /** It draws those who hunt: see carrying.ts. */
  draws?: true
}>

/** What each step makes a weapon worth more: far less than it costs. */
const STEP_WORTH = 10
const NOWHERE = { 1: 0, 2: 0, 3: 0, 4: 0 } as const

/** From outside to the inn. What was bettered comes from the inn itself. */
const PLAIN: Readonly<Record<Exclude<LootId, `${string}${1 | 2 | 3}`>, Found>> =
  {
    /** Hangs in the lobby, and is remarked on. There is only one, which lies in a place of its own. */
    trophy: {
      ...{ rarity: "odd", size: 4, worth: 200 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** A box of it is a day for everybody: see portions.ts in src/game/sim. */
    food: {
      ...{ rarity: "uncommon", size: 2, worth: 45 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** Bottles of it, which the guests drink in a day. */
    water: {
      ...{ rarity: "uncommon", size: 2, worth: 40 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** The generator of the inn burns it. It comes out of a pump. */
    fuel: {
      ...{ rarity: "rare", size: 4, worth: 80 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** So does this, for a third as long. It comes out of a car: see siphoning.ts. */
    littleFuel: {
      ...{ rarity: "uncommon", size: 2, worth: 30 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** Gets a guest well who is ill, and who pays for it. */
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
    /** For whoever is hurt and can still stand, which nobody can with one heart: see HITS, */
    bandage: {
      ...{ rarity: "uncommon", size: 1, worth: 30 },
      lies: { 1: 3, 2: 3, 3: 3, 4: 3 },
    },
    /** Rounds for the pistol, which go into one's pockets at once: see ROUNDS. */
    cartridges: {
      ...{ rarity: "uncommon", size: 0, worth: 10 },
      lies: { 1: 1, 2: 2, 3: 4, 4: 4 },
    },
    /** Both are used up by what is made for the night: see WARES. */
    metal: {
      ...{ rarity: "uncommon", size: 2, worth: 30, draws: true },
      lies: { 1: 6, 2: 9, 3: 9, 4: 6 },
    },
    wood: {
      ...{ rarity: "common", size: 2, worth: 20 },
      lies: { 1: 9, 2: 9, 3: 5, 4: 2 },
    },
    /** It is the inn's as soon as one is home. Guests buy all else: see selling.ts in src/game/sim. */
    money: {
      ...{ rarity: "common", size: 1, worth: 25 },
      lies: { 1: 4, 2: 4, 3: 4, 4: 4 },
    },
    tins: {
      ...{ rarity: "common", size: 1, worth: 12 },
      lies: { 1: 6, 2: 5, 3: 3, 4: 1 },
    },
    silver: {
      ...{ rarity: "rare", size: 2, worth: 120 },
      lies: { 1: 0, 2: 1, 3: 3, 4: 5 },
    },
    painting: {
      ...{ rarity: "odd", size: 4, worth: 280 },
      lies: { 1: 0, 2: 0, 3: 1, 4: 4 },
    },
    /** What makes an inn a nice one. Each has places of its own to lie in: see LOOKED_FOR. */
    comb: {
      ...{ rarity: "common", size: 1, worth: 8 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    soap: {
      ...{ rarity: "common", size: 1, worth: 12 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    book: {
      ...{ rarity: "uncommon", size: 1, worth: 15 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    blanket: {
      ...{ rarity: "uncommon", size: 2, worth: 30 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    wine: {
      ...{ rarity: "uncommon", size: 1, worth: 40 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** For the stove of the kitchen. There is only one, in a place of its own. */
    burner: {
      ...{ rarity: "rare", size: 2, worth: 60 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** To cook in, once there is a kitchen */
    pots: {
      ...{ rarity: "uncommon", size: 2, worth: 25 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** For the scrubber, in this order. They lie out there only while it lacks them: see PARTS. */
    battery: {
      ...{ rarity: "rare", size: 2, worth: 45 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    seal: {
      ...{ rarity: "rare", size: 1, worth: 25 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /**
     * What somebody at the inn has asked for, or wants taken somewhere. It lies only where that says,
     * and nobody pays for it.
     */
    panSign: {
      ...{ rarity: "odd", size: 2, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    kettle: {
      ...{ rarity: "odd", size: 1, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    jamPan: {
      ...{ rarity: "odd", size: 2, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    starter: {
      ...{ rarity: "odd", size: 1, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    butter: {
      ...{ rarity: "odd", size: 1, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    breadTin: {
      ...{ rarity: "odd", size: 2, worth: 0 },
      lies: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    /** To fight with. Whoever has brought one home takes it along on each night, */
    nailer: {
      ...{ rarity: "uncommon", size: 2, worth: 45 },
      lies: { 1: 1, 2: 2, 3: 2, 4: 2 },
    },
    shotgun: {
      ...{ rarity: "rare", size: 2, worth: 80 },
      lies: { 1: 0, 2: 1, 3: 2, 4: 3 },
    },
    /** and rounds for them, which go into one's pockets too. */
    nails: {
      ...{ rarity: "common", size: 0, worth: 4 },
      lies: { 1: 1, 2: 2, 3: 2, 4: 2 },
    },
    shells: {
      ...{ rarity: "uncommon", size: 0, worth: 8 },
      lies: { 1: 1, 2: 1, 3: 2, 4: 3 },
    },
  }

const bettered = (kind: FoundId, steps: 1 | 2 | 3): Found => ({
  ...{ ...PLAIN[kind], lies: NOWHERE },
  worth: PLAIN[kind].worth + steps * STEP_WORTH,
})
export const FOUND: Readonly<Record<LootId, Found>> = {
  ...PLAIN,
  nailer1: bettered("nailer", 1),
  nailer2: bettered("nailer", 2),
  nailer3: bettered("nailer", 3),
  shotgun1: bettered("shotgun", 1),
  shotgun2: bettered("shotgun", 2),
  shotgun3: bettered("shotgun", 3),
}
/**
 * Where one would look for a small thing: in these kinds of spots, in these places if it says
 * so, and of a hundred things there it is so many.
 */
type LookedFor = Readonly<{
  in?: readonly string[]
  at?: readonly string[]
  often: number
}>
const SHOPS = ["gasStation", "chemist", "petrol", "wash", "hotel"]
export const LOOKED_FOR: Partial<Record<LootId, LookedFor>> = {
  soap: {
    in: ["shelf", "shopCounter", "cupboard", "washer", "trolley"],
    ...{ at: SHOPS, often: 20 },
  },
  comb: {
    in: ["shelf", "shopCounter", "till", "counter", "reception", "wardrobe"],
    ...{ at: SHOPS, often: 16 },
  },
  book: {
    in: ["suitcases", "bookcase", "desk", "bus", "truckCab", "caravan"],
    often: 20,
  },
  blanket: { in: ["car", "van", "truckCab", "caravan", "bed"], often: 6 },
  wine: {
    in: [
      ...["lunchCounter", "counter", "table", "altar"],
      ...["shelf", "cupboard", "fridge", "crates"],
    ],
    ...{ at: ["diner", "dinerKitchen", "hotel", "church"], often: 16 },
  },
  pots: {
    in: [
      ...["oven", "fridge", "crates", "cupboard", "shelf"],
      ...["lunchCounter", "counter", "table"],
    ],
    ...{ at: ["diner", "dinerKitchen", "hotel", "bakery"], often: 25 },
  },
  // In what was left at the gas station for good, or on the bench beside it
  battery: {
    in: ["car", "van", "workbench"],
    ...{ at: ["gasStation", "pumps", "scrapyard", "petrol", "row"], often: 12 },
  },
  // Among spares for machines
  seal: {
    in: ["van", "barrels", "crates", "shelf", "washer", "generator"],
    ...{ at: ["loggers", "bunkhouse", "wash", "fair"], often: 20 },
  },
}
/** Which of these lie out there only for as long as they are of use at the inn. */
export const PARTS = ["battery", "seal"] as const satisfies readonly LootId[]
/** Of a hundred things where nobody would look for them, so many are one of these all the same. */
export const LIES_ANYWHERE = 3

/** Whether one would look for it there. */
export const isLookedForIn = (
  { parts }: Pick<TownMap, "parts">,
  spot: Spot,
  what: LootId,
): boolean => {
  const looked = LOOKED_FOR[what]
  if (!looked) return false
  const { in: kinds, at: places } = looked
  if (kinds && !kinds.includes(spot.kind)) return false
  if (!places) return true
  const [x, y] = [spot.x + spot.width / 2, spot.y + spot.height / 2]
  return parts.some(
    ({ id, area }) =>
      places.includes(id) &&
      x >= area.x &&
      x <= area.x + area.width &&
      y >= area.y &&
      y <= area.y + area.height,
  )
}

/** What has a place of its own at the inn. All else goes into the chest: see chest.ts. */
export const OWN_PLACES: readonly LootId[] = [
  ...(["food", "water", "fuel", "littleFuel"] as const),
  ...(["medicine", "trophy"] as const),
]

/** What the inn uses up, day by day. So it lies out there again each night. */
export const USED_UP: readonly LootId[] = ["food", "water", "flour"]

/** How many rounds lie there in one. They are meant to be scarce: see raidBots.test.ts. */
export const ROUNDS = { cartridges: 2, shells: 2, nails: 2 } as const
/** What lies there with a weapon, so that nobody finds one that is of no use. */
export const GOES_WITH: Partial<Record<LootId, LootId>> = {
  ...{ shotgun: "shells", nailer: "nails" },
}
export const LOOT = Object.keys(FOUND) as readonly LootId[]

/** How many places all this takes up. */
export const takenUp = (all: readonly LootId[]): number =>
  all.reduce((sum, each) => sum + FOUND[each].size, 0)

/** Whether anybody pays for it: not for what a story asks for. */
export const isPaidFor = (what: LootId): boolean => FOUND[what].worth > 0

/** What is worth most for the place it takes up is first. */
export const byWorth = (one: LootId, other: LootId): number =>
  worthByPlace(other) - worthByPlace(one)
const worthByPlace = (each: LootId) =>
  // What takes up no place comes first, and what can't be bought back.
  FOUND[each].size === 0 || !isPaidFor(each)
    ? 1000
    : FOUND[each].worth / FOUND[each].size

/** What the kitchen makes for whoever goes out. It lasts for one night. */
export const MEALS = {
  pancakes: { speed: 90 },
} as const
export type MealId = keyof typeof MEALS

export type Costs = Readonly<{
  price: number
  needs: Readonly<{ wood: number; metal: number }>
}>
/**
 * What each step costs that a gun is bettered by, one after another: see raid/betters.ts. The
 * first comes after some two good trips, as a trip that searches four places brings home some one
 * piece of metal, and other things want it too. All of them for all guns are two weeks of that.
 */
export const STEP_COSTS = [
  { price: 60, needs: { wood: 0, metal: 1 } },
  { price: 90, needs: { wood: 0, metal: 1 } },
  { price: 130, needs: { wood: 0, metal: 2 } },
] as const satisfies readonly Costs[]

/** What guests' money buys, once and for everybody, with some of what was brought home. */
export const WARES = {
  /** It has so many rounds more in it, but they have to be found. */
  magazine: { ...STEP_COSTS[0], rounds: 4 },
  /** What else is made of the pistols, one after the other, and of the knives. */
  pistolReload: STEP_COSTS[1],
  pistolQuiet: STEP_COSTS[2],
  knifeQuick: STEP_COSTS[0],
  backpack: { price: 60, needs: { wood: 1, metal: 0 }, places: 4 },
  /** For the mask: it is made, not bought. One has so many steps outdoors with it. */
  // Two minutes
  filter: { price: 0, needs: { wood: 0, metal: 2 }, outdoors: 2400 },
  /** One more blue heart for whoever has one. It is some four good trips, of which most bring a piece of metal. */
  plate: { price: 120, needs: { wood: 0, metal: 3 }, blue: 1 },
} as const
export type WareId = keyof typeof WARES

/** One filter after the other, each better than all before it. There is only the first yet. */
export const FILTERS = ["filter"] as const satisfies readonly WareId[]

/** What the pistols are bettered by, in this order, and the knives. Everybody has both. */
export const PISTOL_STEPS = [
  ...(["magazine", "pistolReload", "pistolQuiet"] as const),
] as const satisfies readonly WareId[]
export const KNIFE_WARES = ["knifeQuick"] as const satisfies readonly WareId[]

/** How many of these an inn has, up to the first that it hasn't. */
export const stepsBy = (
  steps: readonly WareId[],
  owns: readonly WareId[],
): number => {
  const first = steps.findIndex((each) => !owns.includes(each))
  return first < 0 ? steps.length : first
}

/** What hangs beside the front door: of each row the first that the inn hasn't got yet. */
export const WARE_ROWS: readonly (readonly WareId[])[] = [
  ["magazine"],
  ["backpack"],
  FILTERS,
]

/** How much a backpack holds without any of that. */
const PLACES = 8

export const placesIn = (owns: readonly WareId[]) =>
  PLACES + (owns.includes("backpack") ? WARES.backpack.places : 0)

/** How many hits one takes out there. Nothing gives more yet. */
export const HITS = 1

/** What somebody goes out with, and how many rounds their pistol holds, who has eaten that, in an inn that has bought these. */
export const gearFor = (
  meals: readonly MealId[],
  owns: readonly WareId[],
): NonNullable<Fighter["gear"]> => {
  const pistol = stepsBy(PISTOL_STEPS, owns)
  const knife = stepsBy(KNIFE_WARES, owns)
  return {
    hearts: HITS,
    speed:
      YARD.fighter.speed +
      (meals.includes("pancakes") ? MEALS.pancakes.speed : 0),
    rounds:
      RAID.pistol.holds +
      (owns.includes("magazine") ? WARES.magazine.rounds : 0),
    ...(pistol > 0 && { pistol }),
    ...(knife > 0 && { knife }),
  }
}

/** For how many steps somebody can be outdoors on a trip. What of theirs makes that longer goes in here. */
export const outdoorsFor = (owns: readonly WareId[]): number => {
  const filter = FILTERS.findLast((each) => owns.includes(each))
  return filter ? WARES[filter].outdoors : NIGHT.clock.most
}

/** What the armorer makes, one after the other. More can be added to it. */
export const MADE_BY_ARMORER = ["plate"] as const satisfies readonly WareId[]

/**
 * How many rounds he makes of one piece of scrap metal, and how many one has at most by that:
 * few enough to count them.
 */
export const MADE_ROUNDS = {
  cartridges: { gives: 5, most: 25 },
  shells: { gives: 4, most: 12 },
  nails: { gives: 6, most: 18 },
} as const satisfies Readonly<Record<keyof typeof ROUNDS, object>>

/** What a blue heart costs that is broken, to have it mended. */
export const MENDS = 10

/** Which wares give everybody one more. */
const MORE_BLUE: Readonly<Partial<Record<WareId, number>>> = {
  plate: WARES.plate.blue,
}

/** How many blue hearts somebody has who has any, in an inn that owns these. The first is a gift. */
export const blueWith = (owns: readonly WareId[]): number =>
  owns.reduce((sum, each) => sum + (MORE_BLUE[each] ?? 0), 1)

/** What the baker makes of one sack of flour, and what a guest pays for a loaf, and with coffee. */
export const BREAD = { loaves: 4, price: 18, withCoffee: 32 } as const
