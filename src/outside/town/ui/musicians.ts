import type { Piece } from "./streetMusic"

/*
 * Five who are up to no good, and watch whoever is outside. One of them plays on each trip, a note
 * at a time, as one goes: who they are, how patient, and what they
 * do once one is hunted. How it is played is in liveKey.ts, and what they sound like in
 * scripts/musicians.mjs.
 */

/** The four that come in turn, and those that join them */
export const FOUR = ["one", "two", "three", "four"] as const
export const LOW = ["low", "lower"] as const
export const HIGH = ["high", "higher"] as const
export const NOTES = [...FOUR, ...LOW, ...HIGH] as const
export type Note = (typeof NOTES)[number]

type Temper = Readonly<{
  /** Next to the piano, for them to be about as loud */
  loud: number
  /** So many times as loud are they while one is hunted. */
  wild?: number
  /** So many times as long are their silences as those of the piano. */
  rests: number
  /** How many notes come one after the other, and how many seconds lie between them. */
  phrase: readonly [number, number]
  /**
   * What sticks while one is hunted: when it begins, how many seconds lie between two at first,
   * how much faster it gets, and down to what. Or null for who falls silent then, with all else.
   */
  sticks: Readonly<{
    after: number
    every: number
    faster: number
    least: number
  }> | null
  /** For how long all is silent once one got away, and up to how much longer. */
  after: readonly [number, number]
}>

export const MUSICIANS = {
  /** At a piano. Knows that one comes back this way, and strikes one key. */
  patient: {
    ...{ loud: 1, rests: 1, phrase: [1, 0], after: [9, 4] },
    sticks: { after: 0.9, every: 0.75, faster: 0.88, least: 0.17 },
  },
  /** With a music box, an accordion and a xylophone. Wants to play, and winds it up until it jams. */
  child: {
    ...{ loud: 0.75, rests: 1.3, phrase: [4, 0.55], after: [7, 3] },
    sticks: { after: 0.6, every: 0.5, faster: 0.9, least: 0.09 },
  },
  /** With a cello, horns and violins. Likes the chase better than the catch. */
  hunter: {
    ...{ loud: 0.45, wild: 2, rests: 1.3, phrase: [2, 3.2], after: [8, 4] },
    sticks: { after: 0.7, every: 0.45, faster: 0.96, least: 0.24 },
  },
  /** With a church bell, an organ and low brass. Has all the time in the world, also then. */
  judge: {
    ...{ loud: 0.6, wild: 1.8, rests: 1.6, phrase: [1, 0], after: [12, 5] },
    sticks: { after: 1.8, every: 1.8, faster: 0.93, least: 0.6 },
  },
  /** Hums, with a harp and a choir that breathes. Stops as soon as something has seen one. */
  mother: {
    ...{ loud: 0.45, rests: 1.2, phrase: [4, 1.5], after: [2, 2] },
    sticks: null,
  },
} as const satisfies Readonly<Record<string, Temper>>
export type Musician = keyof typeof MUSICIANS
export const temperOf = (musician: Musician): Temper => MUSICIANS[musician]

/** What is heard on each trip, in turns: a piece with somebody who joins in, or somebody alone. */
export const TURNS: readonly Readonly<{ piece?: Piece; by: Musician }>[] = [
  { piece: "erlking", by: "hunter" },
  { by: "patient" },
  { piece: "lacrimosa", by: "judge" },
  { by: "child" },
  { piece: "doppelganger", by: "patient" },
  { by: "hunter" },
  { piece: "maiden", by: "mother" },
  { by: "judge" },
  { piece: "catacombs", by: "child" },
  { by: "mother" },
  { piece: "midnight", by: "judge" },
  { piece: "miserere", by: "patient" },
  { piece: "nature", by: "mother" },
]
