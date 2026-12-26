import {
  AFFAIR_LINES,
  AFFAIR_OPENINGS,
  type AffairChoiceId,
  type AffairLineId,
} from "./affairLines"

/*
 * What is said in all stories of many days. Each has its lines in a file of its own.
 */

export type StoryLineId = AffairLineId
export type StoryChoiceId = AffairChoiceId

// A save code has a character for each, by its place here: new stories go to the end.
export const STORY_LINES = { ...AFFAIR_LINES }

/** Those that aren't answers to anything. */
export const STORY_OPENINGS: readonly StoryLineId[] = [...AFFAIR_OPENINGS]

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
