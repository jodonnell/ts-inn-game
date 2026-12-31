import type { LootId } from "@/src/outside/town/sim/place"
import type { Tip } from "./townHud"

/*
 * All that is said and written over the street of the town.
 */

export type TownWords = Readonly<{
  loot: Readonly<Record<LootId, string>>
  /** What each is good for. */
  uses: Readonly<Record<LootId, string>>
  /** Of what draws those who hunt. Nobody knows why it does. */
  draws: string
  /** What E does. */
  does: Readonly<{
    search: string
    pump: string
    pumping: string
    takeCan: string
    canIsTooBig: string
    pumpIsDry: string
    siphon: string
    smallCanIsTooBig: string
    pickUp: string
    dropIsTooBig: string
  }>
  found: string
  pack: string
  empty: string
  unknown: string
  drag: string
  turn: string
  shove: string
  arrows: string
  take: string
  takeAll: string
  leave: string
  places_: (used: number, most: number) => string
  /** How far one's steps are heard with what one carries, from an empty backpack to a full one. */
  loud: Readonly<{ name: string; levels: readonly string[] }>
  /** The clock at the top: how long one can still be outdoors. */
  outdoors: string
  outOfTime: string
  leaving: string
  leavingSomebody: string
}>

/** What is said of a trip by the game that it is in. */
export type TripWords = Readonly<{
  /** What each thing is good for there. */
  uses: Readonly<Record<LootId, string>>
  /** So many things in there are still to be uncovered, which "take all" leaves. */
  toCome: (many: number) => string
  /** Few keys at a time, in place of all of them at once. */
  tips: Readonly<
    Record<
      Tip,
      readonly Readonly<{ keys: string; pad?: string; does: string }>[]
    >
  >
}>

export const TOWN_WORDS: TownWords = {
  loot: {
    medicine: "Medicine",
    flour: "Sack of flour",
    ...{ food: "Food from the diner", fuel: "Can of fuel" },
    littleFuel: "Small can of fuel",
    water: "Bottled water",
    wood: "Wood",
    metal: "Scrap metal",
    money: "Money",
    ...{ comb: "Comb", soap: "Soap", book: "Book" },
    ...{ blanket: "Blanket", wine: "Bottle of wine" },
    tins: "Tinned peaches",
    ...{ burner: "Burner for a stove", pots: "Pots and pans" },
    ...{ battery: "Car battery", seal: "Rubber seal" },
    bandage: "Bandage",
    cartridges: "Cartridges",
    coffee: "Real coffee",
    silver: "Silver",
    painting: "Painting",
    trophy: "Stuffed trout",
    ...{ nailer: "Nail gun", shotgun: "Shotgun" },
    ...{ nails: "Nails", shells: "Shells" },
  },
  uses: {
    medicine: "for whoever is ill",
    flour: "a day of bread",
    food: "four portions, one a day for each",
    water: "four portions, one a day for each",
    fuel: "keeps the generator running for days, and the lights on",
    littleFuel: "keeps the generator running for a day",
    wood: "to build with, and for a larger backpack",
    metal: "to build with, for a magazine or a mask filter",
    money: "",
    comb: "all its teeth. Guests like that in a comb",
    soap: "still in its paper",
    book: "somebody stopped at page 94",
    blanket: "warm, and hardly smells of dog",
    wine: "a good year. Nobody remembers which",
    tins: "guests buy them, syrup and all",
    burner: "for the stove of the kitchen",
    pots: "for the kitchen. Nobody cooks in their hands",
    battery: "for the scrubber. It has outlived its car",
    seal: "for the scrubber. It fits nearly everything, but only nearly",
    bandage: "good for a scratch. Nothing out here leaves one",
    cartridges: "for the pistol",
    coffee: "guests pay more for bread with it",
    silver: "sells well",
    painting: "sells very well",
    trophy: "for the lobby. It looks at you.",
    nailer: "quiet, and good at a distance",
    shotgun: "one of these is enough. All of the street hears it.",
    nails: "for the nail gun",
    shells: "for the shotgun",
  },
  draws: "They find you sooner with it.",
  does: {
    search: "Search",
    pump: "Start the pump. It is loud",
    pumping: "Hold to fill it faster",
    takeCan: "Take the can of fuel",
    canIsTooBig:
      "The can is full, and needs four places together. Tab opens your backpack",
    pumpIsDry: "Not a drop left",
    siphon: "Hold to get the fuel out of it",
    smallCanIsTooBig:
      "It has fuel, but a small can needs two places. Tab opens your backpack",
    pickUp: "Pick it up",
    dropIsTooBig: "It doesn't fit into your backpack. Tab opens it",
  },
  found: "Found",
  pack: "Backpack",
  empty: "Nothing left",
  unknown: "Not searched yet",
  drag: "drag to move",
  turn: "turn",
  shove: "shove",
  arrows: "Shift + arrows",
  take: "take or put back",
  takeAll: "take all",
  leave: "leave",
  places_: (used, most) => `${used} of ${most} places`,
  loud: {
    name: "Your steps",
    levels: ["quiet", "a little loud", "loud", "very loud"],
  },
  outdoors: "Time left outdoors",
  outOfTime: "Out of time. Nobody can help you up now.",
  leaving: "In you go",
  leavingSomebody: "Stay in the door to leave without them",
}
