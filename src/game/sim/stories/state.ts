/*
 * How far the stories are that go on at the inn. Plain data, as all of the game's state: what is
 * in them is in residents.ts.
 */

export type StoryId = "ambrose" | "basil"

/** What came of them, and stays at the inn. */
export type KeepsakeId =
  | ("sign" | "lid" | "ticket" | "starter" | "butter" | "note")
  | ("lighthouse" | "clock" | "cutting" | "nightLight" | "photograph")

/** How far one of those who live here is with what they want. */
export type Telling = Readonly<{
  /** Which of their steps, counted from 0. It is as many as there are once all are over. */
  step: number
  /**
   * - rests: until the next comes
   * - asks: they have a wish, which nobody has heard to its end
   * - waits: somebody has
   * - left: what they wanted taken somewhere stands there, and isn't answered yet
   * - answers: it is, which they have to tell
   * - late: nobody did it, which they have to tell too
   */
  does: "rests" | "asks" | "waits" | "left" | "answers" | "late"
  /** The day since which they do that. */
  since: number
  /** What they want taken somewhere is still with them, as there was no room for it. */
  keeps?: true
}>

export type RegularId = "silas" | "kevin" | "judith" | "hugo" | "stanley"

/** How it stands with one of the guests who come back: see regulars.ts. */
export type Regular = Readonly<{
  /** How often they have stayed. */
  visits: number
  does: "away" | "here"
  /** The day since which they do that. */
  day: number
  /** How it was the last time they stayed. */
  last?: "well" | "badly"
  /** There was no room for them the last time. */
  wasFull?: true
  /** Who they are among the guests, while they are here, */
  guest?: string
  /** and whether they have been given a room, */
  hasRoom?: true
  /** since which step they have waited for it at the desk, */
  waits?: number
  /** whether they got what they wanted, once that is sure, */
  got?: "yes" | "no"
  /** and what of all that they have to say somebody has heard. */
  heard?: readonly ("Hello" | "Chat" | "Bye")[]
}>

export type Stories = Readonly<{
  /** The day on which something of any of them last began. */
  last?: number
  residents: Readonly<Partial<Record<StoryId, Telling>>>
  /** Whoever isn't in it has never been here. */
  regulars?: Readonly<Partial<Record<RegularId, Regular>>>
  /** In the order in which it came. */
  made: readonly KeepsakeId[]
}>
