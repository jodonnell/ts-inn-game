import type { Point } from "@/src/shared/sim/places"
import type { FoundId, Gear } from "../raid/kit"
import type { Mind } from "../raid/state"
import type { ArenaId, MapId } from "./arena"

/*
 * What is going on in the yard, as plain data: whole numbers and no more, as all of the
 * game's state. Places are in the units of the inn's maps, from the yard's north-west corner,
 * ways are as geometry.ts has them, and moments are steps of the game.
 */

/** Somebody who fights: one for each player, by their id. */
/** How many blue hearts are whole, and how many there are with the broken ones. */
export type Blue = Readonly<{ left: number; most: number }>

export type Fighter = Point &
  Readonly<{
    /** Where their pistol points. */
    aim: number
    /** Which way they walked last. */
    way: number
    /** They walk now. */
    goes?: true
    /** They run, where that makes a difference. */
    runs?: true
    hearts: number
    /** Those worn over them, which go first. It is missing for who has none. */
    blue?: Blue
    /** Since when they roll, if they do. */
    rolls?: number
    /** From when on they can roll again. */
    rested: number
    /** They have asked for a roll that couldn't be yet: it still comes until then. */
    wants?: number
    /** When they were hurt last. */
    hurt?: number
    /** For how many steps they have stood in acid. */
    wades?: number
    /** What is left in the magazine. */
    rounds: number
    /** From when on the pistol can shoot again. */
    ready: number
    /** They have pulled the trigger, and it still counts until then: see trigger.ts. */
    pulls?: number
    /** When they pulled the trigger of something empty last. */
    clicks?: number
    /** Since when they reload, if they do. */
    loads?: number
    /** How many shots they have fired in all. */
    fired: number
    /** Their hearts are gone, since then, and for so many steps somebody has helped them up. */
    down?: Readonly<{
      since: number
      helped: number
      /** Nobody can help them any more. */
      isForGood?: true
    }>
    /**
     * What they walk and shoot with, if it is better than what the yard gives everybody: how
     * many hearts they have when they are well, how far they go in a step, and how many
     * rounds a magazine of theirs has.
     */
    gear?: Readonly<{
      hearts: number
      speed: number
      rounds: number
      /** How many steps their pistol and their knife were bettered by: see raid/betters.ts. */
      pistol?: number
      knife?: number
    }>
    /** Nobody plays them now. They are left alone, and nobody waits for them. */
    away?: true
    /** Nobody notices them in this step. It is never in the state between two steps. */
    hidden?: true
    /** What they have found to fight with, if anything: see raid/kit.ts. */
    found?: Gear
    /** When they stabbed with their knife last, */
    swings?: number
    /** and since when they bandage themselves, if they do. */
    binds?: number
    /** Since when they stand still, where that matters: see raid/sight.ts. */
    stands?: number
  }>

/** A shot of a player, from where it left the pistol. */
export type Shot = Point &
  Readonly<{
    by: string
    way: number
    /** What it came out of, if that wasn't the pistol. */
    arm?: FoundId
    /** How many steps that was bettered by. */
    steps?: number
    /** Whom it has gone through on its way. */
    through?: string
    /** When it was there. */
    since: number
    /** It has met something, or come to its end: then, and so far from there. */
    over?: Readonly<{ at: number; far: number; on: "foe" | "thing" | "air" }>
  }>

/** They hunt one through the town: see raid/hunting.ts. */
export type HunterKind = "clay" | "glazed"
/** The guests who never checked out. */
export type GuestKind =
  | ("runner" | "spitter" | "last")
  /** They are only there where one goes out: behind their luggage, and calling for the manager. */
  | ("hider" | "caller")
export type FoeKind = GuestKind | HunterKind

/** What a guest who never checked out is up to. */
export type Doing =
  /** They climb in over the fence. */
  | "comes"
  | "walks"
  /** They are about to run, or to spit: the sign to get out of the way. */
  | "warns"
  | "runs"
  /** They are out of breath. */
  | "rests"

export type Foe = Point &
  Readonly<{
    kind: FoeKind
    does: Doing
    since: number
    /** Which way they look, and run or spit. */
    way: number
    /** How much more they take. */
    left: number
    /** From when on they can run or spit again. */
    ready: number
    /** When they were hit last. */
    hit?: number
    /** What still pushes them back in a step. */
    push?: Point
    /** Of the last one: what they are about to do. */
    trick?: "run" | "fan" | "ring"
    /** What they know of anybody, where that matters: see raid/minds.ts. */
    mind?: Mind
  }>

/** What somebody spat or shot at a player, from where it left them. */
export type Spit = Point &
  Readonly<{
    way: number
    since: number
    /** It is acid if this is missing. */
    is?: "bullet"
  }>

/** Acid on the ground, since then. */
export type Puddle = Point & Readonly<{ since: number }>

export type Phase = Readonly<{
  /**
   * - breath: the next wave is about to come
   * - fight: one is here
   * - lost: everybody is down
   * - won: all of them have checked out
   */
  kind: "breath" | "fight" | "lost" | "won"
  since: number
}>

export type Yard = Readonly<{
  arena: ArenaId
  /** Of the town, if it isn't in the usual one. */
  map?: MapId
  /**
   * It is a walk through the town on this of its nights: see town/stroll.ts. It begins at
   * this minute after midnight, or without one at night, for as long as one likes.
   */
  stroll?: Readonly<{ night: number; quiet?: true; minute?: number }>
  /** What all chance goes by: see chance.ts. */
  seed: number
  phase: Phase
  /** Which wave it is, or is to be, counted from 0. */
  wave: number
  /** How many of it have come, and for how many players it is. */
  come: number
  many: number
  /** How many have burst in all. */
  burst: number
  fighters: Readonly<Record<string, Fighter>>
  /** All by ids of their own, each new one at the end. */
  foes: Readonly<Record<string, Foe>>
  shots: Readonly<Record<string, Shot>>
  spits: Readonly<Record<string, Spit>>
  puddles: Readonly<Record<string, Puddle>>
}>
