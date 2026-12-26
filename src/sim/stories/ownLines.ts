import type { StoryPersonId } from "../config/storyPeople"
import type { LineId } from "../dialogue"

/** What the guests of stories say in place of what others would: see named.ts. */
export const STORY_OWN_LINES: Readonly<
  Record<StoryPersonId, Partial<Record<LineId, LineId>>>
> = {
  smith: {
    ...{ needsRoom: "smithArrives", needsRoomAngry: "smithArrives" },
    ...{ goodbyeHappy: "smithLeaves", goodbye: "smithLeaves" },
  },
  jones: {
    ...{ needsRoom: "jonesArrives", needsRoomAngry: "jonesArrives" },
    ...{ goodbye: "gordonTips", goodbyeHappy: "gordonTips" },
    goodbyeUnhappy: "gordonTips",
  },
  helen: {
    ...{ needsRoom: "helenArrives", needsRoomAngry: "helenArrives" },
    ...{ goodbye: "helenLeavesSecret", goodbyeHappy: "helenLeavesSecret" },
    goodbyeUnhappy: "helenLeavesSecret",
  },
  helenKnowing: {
    needsRoom: "helenArrivesKnowing",
    needsRoomAngry: "helenArrivesKnowing",
    ...{ goodbye: "helenLeavesSecret", goodbyeHappy: "helenLeavesSecret" },
    goodbyeUnhappy: "helenLeavesSecret",
  },
  helenTold: {
    ...{ goodbye: "helenLeavesTold", goodbyeHappy: "helenLeavesTold" },
    goodbyeUnhappy: "helenLeavesTold",
  },
  helenCross: {
    ...{ goodbye: "helenLeavesCollided", goodbyeHappy: "helenLeavesCollided" },
    goodbyeUnhappy: "helenLeavesCollided",
  },
}
