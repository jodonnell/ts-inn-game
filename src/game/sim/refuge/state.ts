import type { Yard } from "@/src/outside/combat/sim/yard/state"
import type { Rounds } from "@/src/outside/combat/sim/raid/kit"
import type { Pack } from "@/src/outside/town/sim/packing"
import type { StreetState } from "@/src/outside/town/sim/state"
import type { Point } from "@/src/shared/sim/places"
import type { Made } from "./making"
import type { Wishes } from "./wishes"

/*
 * A game of its own, to try out what home could be: one room of the diner in which a few people
 * hold out, and need more than one brings them. It knows nothing of the inn, and is never saved.
 */

export const PEOPLE = ["mother", "son", "mechanic", "cook"] as const
export type PersonId = (typeof PEOPLE)[number]

/** What is of use in there. A bowl is of what the cook has made. */
export const THINGS = [
  ...(["food", "bowl", "medicine", "battery"] as const),
  ...(["metal", "fuel", "wood", "treat"] as const),
] as const
export type Thing = (typeof THINGS)[number]
export type Bag = Readonly<Record<Thing, number>>

export type Topic = "way" | "self" | "others"

export type Person = Point &
  Readonly<{
    /** Which way they look. */
    faces: number
    /** They are there: neither dead nor gone. */
    alive: boolean
    /** What they think of the player: 0 at first. */
    trust: number
    /** They have eaten today, */
    fed?: true
    /** and for so many nights they haven't. */
    hungry: number
    /** What one has asked them today. */
    asked: readonly Topic[]
    /** What they have been given today. */
    got: readonly Thing[]
    /** They have come to the door, and since when they are away from what they are at. */
    met?: number
  }>

/** Whom, or what, one stands at. */
export type With = PersonId | "bed" | "fire" | "door" | "shelf" | "station"
export type Talk = Readonly<{ with: With; line: string }>

export type Phase =
  /** At home, before one goes out, */
  | "leaving"
  | "out"
  /** and at home again. */
  | "evening"
  /** What became of the night is told, */
  | "morning"
  /** also of the last one. */
  | "over"

export type Refuge = Readonly<{
  day: number
  phase: Phase
  /** The step that began at. */
  since: number
  bag: Bag
  people: Readonly<Record<PersonId, Person>>
  /** The player has eaten today. */
  ate: boolean
  /** The boy has had his medicine tonight, */
  dosed?: true
  /** or something to keep him warm, */
  warm?: true
  /** which has saved him once. */
  wasWarm?: true
  /** The mechanic's: it gets worse until it is seen to. */
  hand: "bad" | "well"
  /** What cleans the air. */
  machine: "dead" | "tonight" | "mended"
  knowsWay?: true
  promised?: true
  lied?: true
  /** One was carried home the last time. */
  fell?: true
  talk?: Talk
  /** The needle: for how many steps E has been held, and how often it went wrong. */
  shot?: Readonly<{
    held: number
    misses: number
    /** E is still down from before it. */
    waits?: true
  }>
  /** What there is to tell of the last night. */
  report: readonly string[]
  /** What stays with the player from trip to trip. */
  pack: Pack
  rounds?: Rounds
  /** What was made for out there. It is missing where nothing can be. */
  made?: Made
  /**
   * What each asks for, and how much they like the two. With it nobody dies, and all of them need
   * only that one thing.
   */
  wishes?: Wishes
}>

export type RefugeState = StreetState &
  Readonly<{
    yard: Yard
    refuge: Refuge
  }>
