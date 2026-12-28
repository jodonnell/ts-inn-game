import type { LootId } from "@/src/outside/town/sim/place"
import type { Guest } from "@/src/sim/state"
import type { Point } from "@/src/shared/sim/places"
import type { Place } from "@/src/sim/world"
import type { EventLineId, NoteId } from "./lines"

/*
 * What goes on of the events that only a game with a town has. Plain data, as all of the
 * game's state. Nothing of it is there while nothing goes on.
 */

/** Somebody who goes about the inn by the rules of an event. */
export type Walker = Pick<Guest, "place" | "through">

/** What a player is told by somebody of an event: see `Talk` for the others. */
export type EventTalk = Readonly<{
  who: string
  line: EventLineId
  /** Which part of it, counted from 0. */
  page: number
}>

/** The odd things that who has no mask does, one after another. */
export const ODD = ["wall", "counts", "names"] as const
type Odd = (typeof ODD)[number]

/** Somebody without a mask: see noMask.ts. */
export type NoMask = Walker &
  Readonly<{
    id: string
    look: number
    /** What they have to give once they are themselves again. */
    gift: LootId
    /** They wait at the door, are odd, are themselves again, or are on their way out. */
    does: "waits" | "isOdd" | "isWell" | "leaves"
    since: number
    odd?: Odd
    /** They are where they were going. */
    isThere?: true
  }>

/** A guest who gets fuel out of the generator: see hose.ts. */
export type Hose = Readonly<{
  who: string
  /** They go there, are at it, go back, or have done so without a word from anybody. */
  does: "goes" | "siphons" | "back" | "hides"
  since: number
  took: number
  /** How much they get, if nobody comes. */
  most: number
  /** What drips on the way back. */
  drops: readonly Place[]
  /** Somebody has had words with them, and they are only on their way back. */
  isCaught?: true
  /** It has been told that there is less in it. */
  isTold?: true
}>

/** A guest who went for a short walk: see wentOut.ts. */
export type WentOut = Readonly<{
  who: string
  /**
   * They go, are out, are so with somebody beside them, have been fetched, or have come back
   * by themselves and stand there.
   */
  does: "goes" | "isOut" | "sought" | "thanks" | "stands"
  since: number
  /** Where they sit out there. */
  at: Point
  /** It has been told that they aren't back. */
  isTold?: true
}>

/** What came home in a box of food: see pantry.ts. */
export type Pantry = Walker &
  Readonly<{
    /** It is in the crate, goes about, runs from somebody, or has curled up. */
    does: "hides" | "about" | "flees" | "curls"
    since: number
    /** Where it goes. */
    to: Place
    /** How often it has run since it last curled up. */
    dashes: number
    /** It has eaten in the night, and nobody has been told yet. */
    hasEaten?: true
  }>

/** Who speaks for some who want a room, and what they give for it. */
export type Group = Walker &
  Readonly<{
    id: string
    look: number
    offers: "fuel" | "food" | "medicine" | "metal"
  }>

/** Two groups who won't sleep under one roof: see twoGroups.ts. */
export type TwoGroups = Readonly<{
  /** Those who are still there. */
  ones: readonly Group[]
  does: "come" | "ask" | "goes"
  since: number
}>

/** The events in which somebody comes in who isn't a guest, and asks for something. */
export const ASKING = ["onlyOne", "receipt", "noDiner"] as const
export type Asking = (typeof ASKING)[number]

/** Some who come in together, and what they are about: see visit.ts. The first of them speaks. */
export type Visit = Readonly<{
  of: Asking
  ones: readonly (Walker & Readonly<{ id: string; look: number }>)[]
  does: "comes" | "asks" | "goes"
  since: number
}>

/** Nobody else is to get a room, for a guest who has paid for that: see onlyOne.ts. */
export type OnlyOne = Readonly<{
  guest: string
  since: number
  /** Who had a room before. */
  others: readonly string[]
}>

/** A guest's machine for air of their own: see ownAir.ts. */
export type OwnAir = Readonly<{
  who: string
  /** Where it stands in their room. */
  at: Place
  since: number
  /** They have paid for what it burns. */
  isPaid?: true
}>

/** The guests want somebody to stay in: see vote.ts. */
export type Vote = Readonly<{
  /** Who says so for all of them. */
  who: string
  /** They come down, stand near the door, or have been promised it. */
  does: "comes" | "asks" | "trusts"
  since: number
  /** Who pays for that, once it has been kept. */
  voters?: readonly string[]
  /** Since when nobody has been in, while whoever has lost the link may still come back. */
  aloneSince?: number
}>

/** A guest who is to be walked somewhere out there: see walkAlong.ts. */
export type WalkAlong = Readonly<{
  who: string
  /**
   * They come down, ask, wait for somebody to go out, are out there with them, have got there, or
   * were left behind. Or they go alone.
   */
  does: "comes" | "asks" | "ready" | "walks" | "there" | "lost" | "alone"
  since: number
  /** Where they want to go. */
  to: Point
}>

/** A guest who counts all others by night: see oneTooMany.ts. */
export type Count = Readonly<{
  who: string
  /** The rooms that they haven't been at yet, in turn, and at how many they have. */
  left: readonly string[]
  did: number
  /** They are on their way to the next door, or at it. */
  does: "goes" | "knocks"
  since: number
  /** How far they are with that one, in steps of one who counts. */
  work: number
  /** Somebody counts along. */
  isHelped?: true
  /** They have been at one of the doors with nobody beside them. */
  hasKnocked?: true
}>

/** The filter of the scrubber is full: see filter.ts. */
export type Filter = Readonly<{
  since: number
  /** For how many steps somebody has been at it. */
  work: number
  /** It has been told that the scrubber stands still for it. */
  isTold?: true
  /** It is clean again since then, and what came out of it still lies there. */
  doneAt?: number
}>

/** A guest who has fallen ill: see fever.ts. */
export type Fever = Readonly<{
  who: string
  /** They are on their way up to their bed, are in their room, or are fetched by a car. */
  does: "goes" | "lies" | "leaves"
  /** Since when they do that. */
  since: number
  /** By when they have to have their medicine, in minutes since the game's first midnight. */
  until: number
  /** Somebody has heard what they need, */
  isTold?: true
  /** has brought them a glass of water, */
  water?: true
  /** or their medicine, on that day. */
  given?: number
  /** They are well again, and sit in the lobby. */
  isUp?: true
  /** The car drives off with them, since that step. */
  goneAt?: number
}>

/** Somebody whom only a guest can see: see halloway.ts. */
export type Halloway = Readonly<{
  /** Whose friend he is, and which seat he has. */
  friend: string
  seat: string
  /** The friend comes down, asks for something for him, he sits there, or he leaves. */
  does: "comes" | "asks" | "sits" | "goes"
  since: number
}>

export type EventsNow = Readonly<{
  talks?: Readonly<Record<string, EventTalk>>
  /** What was told last, to everybody. */
  note?: Readonly<{ id: NoteId; since: number; what?: LootId; room?: string }>
  noMask?: NoMask
  hose?: Hose
  wentOut?: WentOut
  pantry?: Pantry
  twoGroups?: TwoGroups
  filter?: Filter
  fever?: Fever
  /** Guests on their way back to their rooms, once all is said: see guests.ts. */
  homeward?: readonly string[]
  halloway?: Halloway
  visit?: Visit
  onlyOne?: OnlyOne
  ownAir?: OwnAir
  vote?: Vote
  walkAlong?: WalkAlong
  count?: Count
}>

/** The guests who only do what an event has them do. */
export const heldByEvents = ({
  hose,
  wentOut,
  fever,
  homeward = [],
  halloway,
  ownAir,
  vote,
  walkAlong,
  count,
}: EventsNow = {}): readonly string[] => [
  ...(hose && hose.does !== "hides" ? [hose.who] : []),
  ...(wentOut && wentOut.does !== "thanks" ? [wentOut.who] : []),
  ...(fever && fever.does !== "leaves" ? [fever.who] : []),
  ...homeward,
  ...(halloway?.does === "comes" || halloway?.does === "asks"
    ? [halloway.friend]
    : []),
  ...(ownAir && !ownAir.isPaid ? [ownAir.who] : []),
  ...(vote && vote.does !== "trusts" ? [vote.who] : []),
  ...(walkAlong ? [walkAlong.who] : []),
  ...(count ? [count.who] : []),
]
