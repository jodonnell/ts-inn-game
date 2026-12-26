import { AFFAIR_BEATS } from "./affair"
import { BANK_BEATS } from "./bank"
import { DOT_BEATS } from "./dotBeats"
import { IDA_BEATS } from "./ida"
import { OSTRANDERS_BEATS } from "./ostranders"
import { SALLY_BEATS } from "./sally"
import type { StoryBeat } from "./story"

/*
 * The beats of all stories. To add one, name it in memory.ts and put it in here: when it
 * comes, after what, and what it does as it begins. The rest is up to the rules of its story.
 */

export const STORY_BEATS: readonly StoryBeat[] = [
  ...AFFAIR_BEATS,
  ...OSTRANDERS_BEATS,
  ...SALLY_BEATS,
  ...IDA_BEATS,
  ...BANK_BEATS,
  ...DOT_BEATS,
]
