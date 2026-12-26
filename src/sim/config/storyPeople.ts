import type { Named } from "./named"

/*
 * The guests of the stories that go on over many days: see src/sim/stories/. Who comes under
 * another name each time, or for another reason, is another one here with the same look.
 */

export type StoryPersonId = "smith"

/** Their looks, which nobody else has: see storyLodgers.ts in src/render. */
export const STORY_LOOKS = { gordon: 14, bianca: 15, helen: 16 } as const

const { gordon } = STORY_LOOKS

export const STORY_PEOPLE: Readonly<Record<StoryPersonId, Named>> = {
  /** Gordon Pell, who sells conservatories, on his first visit. */
  smith: {
    ...{ personality: "easygoing", trait: "ordinary", purpose: "rest" },
    ...{ nights: 1, look: gordon },
  },
}
