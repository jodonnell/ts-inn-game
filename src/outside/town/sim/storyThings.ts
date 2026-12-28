import type { LootId } from "./place"

/*
 * What somebody at the inn asks for, or wants taken somewhere: see stories/ in src/game/sim. None of
 * it is ever drawn: it lies only where that says.
 */

export const FETCHED = ["panSign", "kettle", "starter", "butter"] as const
export const CARRIED = ["jamPan", "breadTin"] as const

export type FetchedThing = (typeof FETCHED)[number]
export type CarriedThing = (typeof CARRIED)[number]
export type StoryThing = FetchedThing | CarriedThing

const ALL: readonly LootId[] = [...FETCHED, ...CARRIED]

export const isAskedFor = (what: LootId): what is StoryThing =>
  ALL.includes(what)
