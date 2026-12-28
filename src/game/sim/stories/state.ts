/*
 * How far the stories are that go on at the inn. Plain data, as all of the game's state: what is
 * in them is in residents.ts.
 */

export type StoryId = "ambrose" | "basil"

/** What came of them, and stays at the inn. */
export type KeepsakeId =
  "sign" | "lid" | "ticket" | "starter" | "butter" | "note"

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
}>

export type Stories = Readonly<{
  /** The day on which something of any of them last began. */
  last?: number
  residents: Readonly<Partial<Record<StoryId, Telling>>>
  /** In the order in which it came. */
  made: readonly KeepsakeId[]
}>
