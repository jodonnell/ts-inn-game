import type { GunId, Rounds } from "@/src/outside/combat/sim/raid/kit"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { AnyState } from "@/src/shared/sim/state"
import type { Point } from "@/src/shared/sim/places"
import type { FoeKind, Yard } from "@/src/outside/combat/sim/yard/state"
import type { Drop } from "./drops"
import type { Pack } from "./packing"
import type { LootId, RescuedId } from "./place"

/*
 * What there is of the town: what goes on in the street at night besides the fight, which is
 * as in the yard, see yard/state.ts. Plain data, as all of the game's state. Places in the street are in units of the town's map.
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
export type Kept = Readonly<{ arms: readonly GunId[]; rounds: Rounds }>

/** A guest of the inn who sits out there: see stray.ts. */
export type Stray = Freed &
  Readonly<{
    /** Which guest, and what they look like. */
    id: string
    look: number
    /** Where they sat down, or set out from. */
    sits: Point
    /** Where they are walked to. It is missing for who goes home. */
    to?: Point
    /** They have got there, and stay. */
    isThere?: true
  }>

/** Whoever is shut in out there, or has been let out and is brought home. */
export type Captive = Freed & Readonly<{ who: RescuedId }>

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

/** Something that somebody of the inn would like to have taken to a place out there: see errands.ts. */
export type Errand = Readonly<{
  what: LootId
  /** Where it is to be left, by the id of the spot. */
  spot: string
  /** Since which step it stands there. It is missing until then. */
  leftAt?: number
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
  /** What is in each player's backpack and where in it, and how many places it has. */
  packs: Readonly<Record<string, Pack>>
  places: number
  /**
   * What somebody looks into now, and since when: a spot, or their own backpack. They have
   * stood still there.
   */
  searches: Readonly<
    Record<string, Readonly<{ spot: string; since: number; stands?: true }>>
  >
  /** What was left out there the last time, and nobody has fetched yet. */
  bags: readonly Bag[]
  /** What lies where somebody fell, by who that was. It is missing if nothing does. */
  drops?: Readonly<Record<string, Drop>>
  /** The one pump that was started: for how long it has run, and whether its can is gone. */
  pump?: Readonly<{ at: string; ran: number; taken?: true }>
  /**
   * The cars that still have fuel, and for how many steps somebody has been getting it out of
   * each. It is missing in a town without cars.
   */
  cars?: Readonly<Record<string, number>>
  /**
   * How many hunters have come in all, and since when there are too few of them, if so. It is
   * missing where nobody hunts: on a night of before there were any, and in an empty town.
   */
  hunters?: Readonly<{ came: number; since?: number }>
  /** It is the first trip of all, and since when its one enemy is there: see firstTrip.ts. */
  first?: Readonly<{ came?: number }>
  /** It is missing once all of them live in the inn. */
  captive?: Captive
  /** It is missing unless somebody of the inn hasn't come back to it. */
  stray?: Stray
  /** It is missing unless something is to be left somewhere. */
  errands?: readonly Errand[]
  /** For how many steps each can be outdoors on this trip, which goes by what they have, */
  outdoors: Readonly<Record<string, number>>
  /** and for how many they have been: see clock.ts. */
  spent: Readonly<Record<string, number>>
  /**
   * For how many steps now each has stood in the inn's door. It is missing for who hasn't been
   * away from it, as it leads home only then.
   */
  leaves: Readonly<Record<string, number>>
}>

/** What the street is shown from: of a whole game, only that. */
export type StreetState = AnyState &
  Readonly<{
    yard?: Yard
    town?: Readonly<{ nights: number; map?: MapId; night?: Night }>
    /** What the sign of the inn says, which is seen out there. */
    noVacancy?: true
    /** Its electricity: whether it is dark for that, the inn itself knows. */
    power?:
      | Readonly<{ out: number; work: number; noFuel?: true }>
      | Readonly<{ back: number }>
      | null
    /** From which day on it has these: nobody out there sees them before. */
    kitchen?: Readonly<{ opensOn: number }> | null
    bar?: Readonly<{ opensOn: number }>
    wings?: Readonly<Record<string, Readonly<{ isOpen?: true }>>>
    /** What is built there by hand rather than bought, as far as it isn't done. */
    projects?: Readonly<
      Record<string, Readonly<{ stage: number; work: number }>>
    >
  }>
