import type { Point } from "../world"
import type { Kit } from "./kit"

/** What there is of going out besides the fight: see yard/state.ts for all else. */
export type Raid = Readonly<{
  /** What lies about to be taken, by its id. */
  lies: Readonly<Record<string, Lie>>
  /** The player who has what they are out there for. */
  carries?: string
}>

/** Something to fight with, or else what they are out there for. */
export type Lie = Point & Readonly<{ kit?: Kit }>

/** What somebody out there is at, who hasn't been after anybody from the start. */
export type Mood =
  /** They stand about, half asleep. */
  | "dozes"
  | "wanders"
  /** They have heard something, or think that they have seen somebody. */
  | "listens"
  /** They go there to see what it was. */
  | "looks"
  /** They go to where they saw somebody last. */
  | "seeks"
  | "chases"

/** Where somebody is at home, and what they know of anybody. */
export type Mind = Point &
  Readonly<{
    /** How far from there they wander. */
    wanders: number
    mood: Mood
    since: number
    /** How sure they are that somebody is there, up to a hundred. */
    sure?: number
    /** Where they go, or want to look: where somebody was last, or something was heard. */
    at?: Point
    /** Since when they are there. */
    there?: number
    /** When they saw somebody last. */
    saw?: number
  }>
