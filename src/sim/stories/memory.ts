import type { Guest } from "../state"
import type { Past } from "./beats"
import type { StoryLineId } from "./lines"
import type { QuarrelId } from "./quarrels"

/*
 * What the state holds of the stories that go on over many days: see beats.ts. It is short,
 * as it stays in every save: which beats have been, and what was done in each.
 */

/** Every beat of every story, by its story and its place there. */
export const BEAT_IDS = [
  // Of Sally and Lyle
  ...(["sally-1", "sally-2", "sally-3", "sally-4"] as const),
  ...(["sally-5-stays", "sally-5-leaves"] as const),
  // Of the bank
  ...(["bank-1", "bank-2", "bank-3", "bank-4"] as const),
] as const
export type BeatId = (typeof BEAT_IDS)[number]

/** What can be done in one that is remembered. */
export const DEEDS = [
  // The spider that Sally knows by name lives, or its web was swept
  ...(["joanStays", "joanGone"] as const),
  // Lyle was told to sweep it
  "mayGo",
  // Whether he was paid for the day of the card, and she was told of it
  ...(["lylePaid", "lyleUnpaid", "sallyTold", "isBack"] as const),
  // What became of the casserole, and whether he knows whose it was
  ...(["casserolePut", "casseroleBinned", "foodFound", "lyleKnows"] as const),
  // Why he stays, or that he doesn't
  ...(["raised", "sallySpoke", "leaves"] as const),
  // He has his tools, they have said goodbye, and she has come across his comb
  ...(["toolsFetched", "goodbye", "combFound"] as const),
  // What Prudence Tull was told of her letters, and how it went with her director
  ...(["hurt", "mild", "coops"] as const),
  ...(["covered", "named", "booksRight"] as const),
] as const
export type DeedId = (typeof DEEDS)[number]

export type PastBeat = Past<BeatId, DeedId>

/** Who works at the inn, and has a story of their own. */
export const STAFF_IDS = ["sally", "lyle"] as const
export type StaffId = (typeof STAFF_IDS)[number]

/** Who comes in for a story and is no guest. */
export const CAST_IDS = ["crewe"] as const
export type CastId = (typeof CAST_IDS)[number]

/** What they can be up to, by turns. */
export const CAST_DOES = [
  ...(["comes", "asks", "goesUp", "visits", "leaves"] as const),
  ...(["waits", "waitsLonger", "sits"] as const),
] as const

export type CastMember = Readonly<{
  who: CastId
  /** Where their feet are, and the door they are on their way through, as for guests. */
  place: Guest["place"]
  through?: Guest["through"]
  /** What they do, and since which step. */
  does: (typeof CAST_DOES)[number]
  since: number
  /** What they say with nobody talking to them. */
  says?: Guest["says"]
  /** What they say to whoever talks to them. Nobody can without it. */
  toTell?: StoryLineId
  /** The seat they are in: see seats.ts. */
  seat?: string
  /** How often they have done it already. */
  times?: number
}>

/** Who is still to phone the desk from outside: see calls.ts. */
export type StoryCall = Readonly<{
  /** What they begin with, by which they are told from others. */
  line: StoryLineId
  /** From which minute of the game on they ring, and how often nobody has heard them out. */
  ringsAt: number
  missed?: number
}>

export type Stories = Readonly<{
  /** How rude the rudest letter of the bank has been that the inn has had: see stories/bank.ts. */
  letters?: 1 | 2 | 3
  /** The cobweb of the spider that Sally knows by name: see joan.ts. */
  joan?: string
  /** What the staff have to tell players. It is missing if they have nothing: see staff.ts. */
  tells?: Readonly<Partial<Record<StaffId, StoryLineId>>>
  /** The written quarrels that Sally and Lyle have had, and on which day the last: see quarrels.ts. */
  quarrels?: Readonly<{ told: readonly QuarrelId[]; on: number }>
  /** The one that they have right now, and since which step. */
  words?: Readonly<{ quarrel: QuarrelId; since: number }>
  /** The beats that have come, oldest first. */
  beats: readonly PastBeat[]
  /** Those who are there for one and are no guests: see cast.ts. It is missing if there are none. */
  cast?: readonly CastMember[]
  /** Those who are to phone. It is missing if there are none. */
  calls?: readonly StoryCall[]
}>
