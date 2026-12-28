import type { GunId } from "@/src/outside/combat/sim/raid/kit"
import type { Mind } from "@/src/outside/combat/sim/raid/state"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { Point, Rect } from "@/src/shared/sim/places"

/*
 * What a map of the town is: plain data, and nothing that runs. Whoever makes another one
 * needs only this file, and docs/town-plan.md says what has to be so of it. All places are in
 * units, 3200 a tile, from its north-west corner.
 */

export const TILE = 3200

/** What can be found outside, and is worth something at home: see gives.ts. */
export type LootId =
  | "medicine"
  | "flour"
  | "wood"
  | "metal"
  | "money"
  | "wine"
  | "tins"
  | "bandage"
  | "cartridges"
  | "coffee"
  | "silver"
  | "painting"
  /** For the inn's kitchen, for its guests to drink, and for its stove. */
  | ("food" | "water" | "fuel")
  /** What a kitchen is built with, besides wood and metal */
  | ("burner" | "pots")
  /** and what makes the scrubber a better one */
  | ("battery" | "seal")
  /** Small things, which lie where one would look for them. */
  | ("comb" | "soap" | "book" | "blanket")
  /** What is got out of a car: a third of a can from the pump. */
  | "littleFuel"
  /** To fight with out there, also bettered ones: see raid/kit.ts. */
  | (GunId | "nails" | "shells")
  /** What those want who live at the inn, one after another: see stories/ in src/game/sim. */
  | ("panSign" | "kettle" | "jamPan" | "starter" | "butter" | "breadTin")
  /** The odd one, of which there is only one. */
  | "trophy"

/**
 * Whom one can bring home, in this order: whoever is the first of them who isn't there yet is
 * the only one who waits out there.
 */
export const RESCUED = [
  "armorer",
  "baker",
  "sally",
  "lyle",
  "auguste",
  "ramona",
] as const
export type RescuedId = (typeof RESCUED)[number]

/** How dangerous it is, from what is next to the inn to what is furthest from it. */
export type Danger = 1 | 2 | 3 | 4

/**
 * Something that stands there. Nobody gets through it. What it looks like goes by its `kind`,
 * which the rules never ask for, so that a map can have kinds of its own.
 */
export type TownThing = Rect &
  Readonly<{
    kind: string
    /** One shoots and sees over it, as over a bench or a counter. It is missing if not. */
    low?: true
    /** One sees through it. */
    glass?: true
  }>

export type Building = Readonly<{
  id: string
  /** All of it, with its walls. */
  area: Rect
  /** The gaps in its walls that one goes through. Nothing of `things` is in them. */
  doorways: readonly Rect[]
}>

/** Something that is searched by holding E beside it. */
export type Spot = Rect &
  Readonly<{
    id: string
    /** It stands among `things` too, if it is to be in the way. */
    kind: string
    /** How good what lies there is, as a rule: what is far off is worth more. */
    worth: Danger
    /** What is in there each night, until somebody has brought it home. */
    always?: LootId
    /** What is put in there only once somebody at the inn needs it. */
    whenNeeded?: LootId
  }>

/** It gives a can of fuel, and is loud: see pumping.ts. */
export type Pump = Rect &
  Readonly<{
    id: string
    /** Where all go who hear it: beside it, where one can stand. */
    noise: Point
  }>

/** Some have fuel on a day, which is got out of them at their filler: see siphoning.ts. */
export type Car = Rect &
  Readonly<{
    id: string
    /** On one of its long sides, with room before it for somebody to stand. */
    cap: Point
  }>

/** Where somebody stands on a stroll, see stroll.ts. In a town without any, nobody hunts either. */
export type Den = Point &
  Readonly<{
    danger: Danger
    /** How far they wander from there before they have noticed anybody. */
    wanders: number
    /** They sit or are busy there and look that way, on so many of a hundred nights. */
    sits?: Readonly<{
      way: number
      share: number
      does: NonNullable<Mind["sits"]>
    }>
  }>

export type TownPart = Readonly<{ id: string; area: Rect; danger: Danger }>

export type TownMap = Readonly<{
  /** It is missing for the one that is played: see theMap.ts. */
  id?: MapId
  size: Readonly<{ width: number; height: number }>
  /** What the ground is, a later one over an earlier. */
  grounds: readonly Readonly<{ kind: string; area: Rect }>[]
  things: readonly TownThing[]
  buildings: readonly Building[]
  spots: readonly Spot[]
  /** It is missing where none works. */
  pumps?: readonly Pump[]
  /** It is missing where none stand about. */
  cars?: readonly Car[]
  dens: readonly Den[]
  parts: readonly TownPart[]
  /** Where each waits to be freed. */
  people: Readonly<Record<RescuedId, Point>>
  home: Readonly<{
    /** Whoever is in here is through the inn's door. */
    door: Rect
    /** Where players begin, one after another. */
    starts: readonly Point[]
  }>
  /** Where light comes from, and how high up. */
  lamps: readonly (Point & Readonly<{ up: number }>)[]
}>
