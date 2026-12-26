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
  jones: { needsRoom: "jonesArrives", needsRoomAngry: "jonesArrives" },
  helen: { needsRoom: "helenArrives", needsRoomAngry: "helenArrives" },
  helenKnowing: {
    needsRoom: "helenArrivesKnowing",
    needsRoomAngry: "helenArrivesKnowing",
  },
}
