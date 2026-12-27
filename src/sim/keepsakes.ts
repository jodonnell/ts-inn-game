/*
 * What is left in the inn in a story of many days: see stories/things.ts. It is carried and
 * put down like all else, see litter.ts. The state has those that are out.
 */

export const STORY_THINGS = [
  "earring",
  "umbrella",
  "casserole",
  "suitcase",
] as const
export type StoryThing = (typeof STORY_THINGS)[number]

/** There is one of each, so what it is makes its id. */
export const thingIdOf = (thing: StoryThing): string => `keepsake-${thing}`

/** What one is by its id, or undefined for anything else. */
export const storyThingOf = (id: string): StoryThing | undefined =>
  STORY_THINGS.find((thing) => thingIdOf(thing) === id)
