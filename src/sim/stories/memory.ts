import type { Guest } from "../state"
import type { Past } from "./beats"
import type { StoryLineId } from "./lines"

/*
 * What the state holds of the stories that go on over many days: see beats.ts. It is short,
 * as it stays in every save: which beats have been, and what was done in each.
 */

/** Every beat of every story, by its story and its place there. */
export const BEAT_IDS = [
  // Of the bank
  ...(["bank-1", "bank-2", "bank-3", "bank-4"] as const),
] as const
export type BeatId = (typeof BEAT_IDS)[number]

/** What can be done in one that is remembered. */
export const DEEDS = [
  // What Prudence Tull was told of her letters, and how it went with her director
  ...(["hurt", "mild", "coops"] as const),
  ...(["covered", "named", "booksRight"] as const),
] as const
export type DeedId = (typeof DEEDS)[number]

export type PastBeat = Past<BeatId, DeedId>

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

export type Stories = Readonly<{
  /** How rude the rudest letter of the bank has been that the inn has had: see stories/bank.ts. */
  letters?: 1 | 2 | 3
  /** The beats that have come, oldest first. */
  beats: readonly PastBeat[]
  /** Those who are there for one and are no guests: see cast.ts. It is missing if there are none. */
  cast?: readonly CastMember[]
}>
