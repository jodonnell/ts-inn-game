import type { FoundId, Rounds } from "../raid/kit"
import type { Place } from "../world"
import type { Point } from "@/src/shared/sim/places"
import type { FoeKind } from "../yard/state"
import type { MealId, WareId } from "./gives"
import type { HeardId, LineId } from "./lines"
import type { LootId } from "./place"

/*
 * What there is of the town: what goes on in the street at night besides the fight, which is
 * as in the yard, see yard/state.ts, and what has come of it at the inn. Plain data, as all of
 * the game's state. Places in the street are in units of the town's map.
 */

/** What somebody had with them who didn't come home by themselves: see bags.ts. */
export type Bag = Point &
  Readonly<{
    owner: string
    what: readonly LootId[]
    /** What was in their pockets, and in their weapons. */
    rounds?: Rounds
    /** Who stood around them. */
    foes: readonly FoeKind[]
  }>

/** What somebody has to fight with from night to night, for as long as they come home. */
export type Kept = Readonly<{ arms: readonly FoundId[]; rounds: Rounds }>

export type Freed = Point &
  Readonly<{
    way: number
    goes?: true
    /**
     * - waits: until somebody frees them, who has held E for so long
     * - follows: whoever is nearest
     * - ducks: as it is dangerous here
     * - flees: back to where they were, as they were hurt
     * - hides: there, for the rest of the night
     */
    does: "waits" | "follows" | "ducks" | "flees" | "hides"
    since: number
    /** For how many steps somebody has held E beside them. */
    helped: number
    /** They have had one scare, then. The next has them flee. */
    hurt?: number
  }>

export type Night = Readonly<{
  /** What lies where goes by it, and who is about. */
  seed: number
  began: number
  /** Who of those about has a player's hat on, whom they got the night before. */
  hats: Readonly<Record<string, string>>
  /**
   * What lies in the places of each spot that has anything in it. Those that somebody has
   * emptied are null, so that all else stays where one saw it.
   */
  lies: Readonly<Record<string, readonly (LootId | null)[]>>
  /** How many of them are uncovered, from the first, and for how long the next was searched. */
  uncovered: Readonly<Record<string, Readonly<{ shown: number; took: number }>>>
  /** What is in each player's backpack, and how many places it has. */
  packs: Readonly<Record<string, readonly LootId[]>>
  places: number
  /** What somebody looks into now, and since when. They have stood still there. */
  searches: Readonly<
    Record<string, Readonly<{ spot: string; since: number; stands?: true }>>
  >
  /** What was left out there the last time, and nobody has fetched yet. */
  bags: readonly Bag[]
  /** It is missing once they live in the inn. */
  baker?: Freed
  /** Somebody has been away from the inn's door, which leads home only then. */
  isAway?: true
  /** For how many steps all who are up have stood in the inn's door. */
  leaves: number
}>

/** Somebody brought home, who lives in the inn from then on. They are drawn like a guest. */
export type Housemate = Readonly<{
  /** The day they came, as the inn counts them. */
  since: number
  place: Place
  /** The door they go through: see `Guest`. */
  through?: Readonly<{ from: string; to: string; shut: boolean }>
  /** The seat they have, from when they are on the way to it. */
  seat?: string
}>

/** What became of a night, for who wakes up after it. */
export type NightNews = Readonly<{
  kind: "home" | "dawn" | "down"
  at: number
  brought: readonly LootId[]
  /** The baker came home on it. */
  baker?: true
}>

export type Talk = Readonly<{
  /** The id of a guest, or "baker". */
  who: string
  line: LineId
  /** Which part of it, counted from 0. */
  page: number
}>

export type Town = Readonly<{
  seed: number
  /** How many nights somebody has been out. */
  nights: number
  /** What was brought home and isn't used yet. Money is with that of the inn. */
  stock: Readonly<Record<LootId, number>>
  /** What each player has at home to fight with, and takes along. */
  kept: Readonly<Record<string, Kept>>
  /** What of all that has ever been brought. */
  had: readonly LootId[]
  /** What lies out there on the next night that anybody goes out, and only on that. */
  bags: readonly Bag[]
  /** What was heard, in order. It says where to go. */
  heard: readonly HeardId[]
  owns: readonly WareId[]
  /** What each player has eaten for the night to come. */
  meals: Readonly<Record<string, readonly MealId[]>>
  /** The guest who came in hurt, and the day they got their medicine. */
  patient: Readonly<{ id: string; since?: number; isUp?: true; thanked?: true }>
  /** The guest in the lobby who still has something to tell. */
  teller?: string
  baker?: Housemate
  /** Whom the baker has thanked for it. */
  thanked: readonly string[]
  /** What was baked on a day: how much of it is left, and who would like some, since when. */
  bread?: Readonly<{
    day: number
    loaves: number
    /** There is coffee with it. */
    coffee?: true
    wanted: readonly Readonly<{ guest: string; since: number }>[]
    /** Who has had some that day, or has given up on it. */
    had: readonly string[]
  }>
  /** The players with a loaf in hand. */
  carries: readonly string[]
  talks: Readonly<Record<string, Talk>>
  /** Since when somebody is at the front door in the evening. */
  waits?: number
  /** Who has lain down by day, for the time to go by. */
  rests: readonly string[]
  night?: Night
  news?: NightNews
}>
