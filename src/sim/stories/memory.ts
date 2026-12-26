import type { StoryThing } from "../keepsakes"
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
  ...(["affair-1", "affair-2", "affair-3"] as const),
  ...(["affair-4-secret", "affair-5-secret"] as const),
  ...(["affair-4-told", "affair-5-told"] as const),
  ...(["affair-4-collided", "affair-5-collided"] as const),
  ...(["ostranders-0", "ostranders-1", "ostranders-2"] as const),
  ...(["ostranders-3", "ostranders-4-marry"] as const),
  ...(["ostranders-4-friends", "ostranders-4-strangers"] as const),
  // Of Sally and Lyle
  ...(["sally-1", "sally-2", "sally-3", "sally-4"] as const),
  ...(["sally-5-stays", "sally-5-leaves"] as const),
  // Of Ida Thripp
  ...(["ida-1", "ida-2", "ida-3"] as const),
  // Of the bank
  ...(["bank-1", "bank-2", "bank-3", "bank-4"] as const),
  // Of Dot Marsh
  ...(["dot-1", "dot-2", "dot-3", "dot-4"] as const),
] as const
export type BeatId = (typeof BEAT_IDS)[number]

/** What can be done in one that is remembered. */
export const DEEDS = [
  // Gordon Pell has paid for silence, and what became of the earring
  ...(["paid", "earringGiven", "earringKept", "earringBinned"] as const),
  // What his wife was told on the phone
  ...(["lied", "hinted", "told"] as const),
  // And how it turned out for the three of them
  ...(["secret", "collided"] as const),
  // He knows that she is there
  "warned",
  // A room was kept for him, or not, and whether it was the best
  ...(["kept", "refused", "best", "other"] as const),
  // He has been promised a lie
  "took",
  // What she was told as she came for his keys
  ...(["keys", "asleep"] as const),
  // What became of the umbrella of Neil Ostrander: she takes it if it was kept
  ...(["umbrellaGiven", "umbrellaKept", "umbrellaBinned"] as const),
  "umbrellaTaken",
  // And what she was told of him
  ...(["heAsked", "lookedWell"] as const),
  // They had only a wall between them, and what has become of them
  ...(["neighbors", "marry", "friends", "strangers"] as const),
  "wed",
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
  // Ida Thripp has seen that she has the room, taken what isn't hers, and given it back
  ...(["wallKnown", "tookThing", "gaveBack"] as const),
  // What Prudence Tull was told of her letters, and how it went with her director
  ...(["hurt", "mild", "coops"] as const),
  ...(["filthy", "covered", "named", "booksRight"] as const),
  // Dot Marsh was told of a guest, how her taxi was seen to, and that she stays for nothing
  ...(["dotTold", "lent", "lyleMends", "onTheHouse"] as const),
] as const
export type DeedId = (typeof DEEDS)[number]

export type PastBeat = Past<BeatId, DeedId>

/** Who works at the inn, and has a story of their own. */
export const STAFF_IDS = ["sally", "lyle"] as const
export type StaffId = (typeof STAFF_IDS)[number]

/** Who comes in for a story and is no guest. */
export const CAST_IDS = [
  "bianca",
  "helen",
  "gordon",
  "ida",
  "crewe",
  "dot",
] as const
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

/** What comes at a time of a day that a story has set. */
export const CUE_IDS = [
  ...(["biancaComes", "helenComes", "brownComes"] as const),
  ...(["buyerOneComes", "buyerTwoComes"] as const),
  // The second of the Ostranders, whoever that is on that day
  "ostranderComes",
] as const
export type CueId = (typeof CUE_IDS)[number]

/** Who is still to phone the desk from outside: see calls.ts. */
export type StoryCall = Readonly<{
  /** What they begin with, by which they are told from others. */
  line: StoryLineId
  /** From which minute of the game on they ring, and how often nobody has heard them out. */
  ringsAt: number
  missed?: number
}>

export type Suitcase = Readonly<{
  /** The guest room behind whose wardrobe it is, or was. */
  room: string
  /** It waits for her at the desk, or she has it. Else it is there still, or somebody carries it. */
  case?: "desk" | "hers"
  /** What somebody has taken out of it. */
  lacks?: "money" | "letter"
  /** The day on which she got it. */
  on?: number
}>

export type Stories = Readonly<{
  /** The last room that Gordon Pell has had: see affairAfter.ts. */
  hisRoom?: string
  /** The room that Carla Ostrander had on her first visit: see stories/ostranders.ts. */
  herRoom?: string
  /** What waits in the wardrobe of a room for somebody to look there. */
  hidden?: Readonly<{ thing: StoryThing; room: string }>
  /** The suitcase of Ida Thripp, from her first visit on: see suitcase.ts. */
  ida?: Suitcase
  /** The last day on which Dot Marsh came in without more to it than what she has seen. */
  dotOn?: number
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
  /** What is still to come on a day, and at which minute. It is missing if there is nothing. */
  cues?: readonly Readonly<{ cue: CueId; at: number }>[]
}>
