import type { LootId } from "@/src/outside/town/sim/place"
import type { Guest } from "@/src/sim/state"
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
export type Odd = (typeof ODD)[number]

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

export type EventsNow = Readonly<{
  talks?: Readonly<Record<string, EventTalk>>
  /** What was told last, to everybody. */
  note?: Readonly<{ id: NoteId; since: number; what?: LootId }>
  noMask?: NoMask
}>
