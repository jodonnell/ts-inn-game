import { STORY_PEOPLE, type StoryPersonId } from "./storyPeople"
import type { PersonalityId, PurposeId, TraitId } from "./guests"

/*
 * The guests who have a name and a story of their own: see named.ts in src/sim, trevor.ts
 * for that of Percy Vale, porter.ts for Edgar Lumley's, alarms.ts for
 * Kevin Strand's, and ostranders.ts for Neil and Carla Ostrander's.
 */

export type NamedId =
  ("percy" | "edgar" | "kevin" | "neil" | "carla") | StoryPersonId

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
   * guests.ts, and lodgers.ts in src/render. Without one it is any.
   */
  look?: number
  /** Whether they come only once in a game. */
  once?: true
  /** Whether all stars are theirs to give, whatever was wrong. */
  isPleased?: true
}>

const PEOPLE: Readonly<Record<NamedId, Named>> = {
  /** A magician between engagements. */
  percy: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "work" },
    look: 9,
  },
  edgar: {
    ...{ personality: "easygoing", trait: "nightOwl", purpose: "rest" },
    // For him to be there for a whole day of calls
    nights: 2,
    look: 10,
  },
  kevin: {
    ...{ personality: "hurried", trait: "earlyBird", purpose: "work" },
    nights: 1,
  },
  neil: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "vacation" },
    ...{ nights: 1, look: 11, once: true },
  },
  carla: {
    ...{ personality: "hurried", trait: "ordinary", purpose: "vacation" },
    ...{ nights: 1, look: 12, once: true },
  },
  ...STORY_PEOPLE,
}

export const NAMED = { named: PEOPLE }
