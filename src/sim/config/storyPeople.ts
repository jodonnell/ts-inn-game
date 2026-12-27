import type { Named } from "./named"

/*
 * The guests of the stories that go on over many days: see src/sim/stories/. Who comes under
 * another name each time, or for another reason, is another one here with the same look.
 */

export type StoryPersonId = "prudence" | "prudenceWrites"

/** Their looks, which nobody else has: see storyLodgers.ts in src/render. */
export const STORY_LOOKS = {
  prudence: 9,
  crewe: 10,
} as const

const { prudence } = STORY_LOOKS

export const STORY_PEOPLE: Readonly<Record<StoryPersonId, Named>> = {
  /** Prudence Tull, who writes for the bank, and once she writes a novel. */
  prudence: {
    ...{ personality: "ordinary", trait: "ordinary", purpose: "work" },
    ...{ nights: 1, look: prudence },
  },
  prudenceWrites: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "work" },
    ...{ nights: 7, look: prudence },
  },
}
