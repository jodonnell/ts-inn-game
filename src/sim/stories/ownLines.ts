import type { StoryPersonId } from "../config/storyPeople"
import type { LineId } from "../dialogue"

/** What the guests of stories say in place of what others would: see named.ts. */
export const STORY_OWN_LINES: Readonly<
  Record<StoryPersonId, Partial<Record<LineId, LineId>>>
> = {
  prudence: {
    ...{ needsRoom: "prudenceArrives", needsRoomAngry: "prudenceArrives" },
    ...{ goodbye: "prudenceLeaves", goodbyeHappy: "prudenceLeaves" },
    goodbyeUnhappy: "prudenceLeaves",
  },
  prudenceWrites: {
    ...{ needsRoom: "prudenceMovesIn", needsRoomAngry: "prudenceMovesIn" },
    ...{ goodbye: "prudenceIsDone", goodbyeHappy: "prudenceIsDone" },
    goodbyeUnhappy: "prudenceIsDone",
  },
}
