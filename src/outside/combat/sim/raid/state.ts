import type { Point } from "@/src/shared/sim/places"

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
  /** They go to where they think that somebody is, and look about there. */
  | "hunts"

/** What somebody notices others by who has but one sense. */
export type Sense = "sees" | "hears" | "smells"

/** Where somebody is at home, and what they know of anybody. */
export type Mind = Point &
  Readonly<{
    /** How far from there they wander. */
    wanders: number
    /** They are here to find somebody: they hunt whenever others would doze or go home. */
    hunts?: true
    /** They have only that. It is missing for who sees and hears, as most do. */
    senses?: Sense
    /** They are after something that they have noticed, and hurry there. */
    keen?: true
    /**
     * They sit there, or stand there with something to do, until something gets them away
     * from it. Who is asleep sees nobody, and the others don't look up much.
     */
    sits?: "awake" | "asleep" | "busy"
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
