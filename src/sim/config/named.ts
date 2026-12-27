import { STORY_PEOPLE, type StoryPersonId } from "./storyPeople"
import type { PersonalityId, PurposeId, TraitId } from "./guests"

/*
 * The guests who have a name and a story of their own: see named.ts in src/sim.
 */

export type NamedId = StoryPersonId

/** What is known of one of them, where all is drawn for others. */
export type Named = Readonly<{
  personality: PersonalityId
  trait: TraitId
  purpose: PurposeId
  /** How many nights they stay. Without it that is drawn too. */
  nights?: number
  /** For how many of them they pay nothing. */
  nightsFree?: number
  /**
   * Their own look, which nobody else has. Those come after all others: see `looks` in
   * guests.ts, and storyLodgers.ts in src/render. Without one it is any.
   */
  look?: number
  /** Whether they come only once in a game. */
  once?: true
  /** Whether all stars are theirs to give, whatever was wrong. */
  isPleased?: true
}>

export const NAMED = { named: STORY_PEOPLE }
