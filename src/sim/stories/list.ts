import { AFFAIR_BEATS } from "./affair"
import type { StoryBeat } from "./story"

/*
 * The beats of all stories. To add one, name it in memory.ts and put it in here: when it
 * comes, after what, and what it does as it begins. The rest is up to the rules of its story.
 */

export const STORY_BEATS: readonly StoryBeat[] = [...AFFAIR_BEATS]
