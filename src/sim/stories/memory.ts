import type { Past } from "./beats"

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
] as const
export type DeedId = (typeof DEEDS)[number]

export type PastBeat = Past<BeatId, DeedId>

export type Stories = Readonly<{
  /** The beats that have come, oldest first. */
  beats: readonly PastBeat[]
}>
