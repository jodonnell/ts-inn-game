import {
  AFFAIR_LINES,
  AFFAIR_OPENINGS,
  type AffairChoiceId,
  type AffairLineId,
} from "./affairLines"

import {
  OSTRANDERS_LINES,
  OSTRANDERS_OPENINGS,
  type OstrandersChoiceId,
  type OstrandersLineId,
} from "./ostrandersLines"

/*
 * What is said in all stories of many days. Each has its lines in a file of its own.
 */

export type StoryLineId = AffairLineId | OstrandersLineId
export type StoryChoiceId = AffairChoiceId | OstrandersChoiceId

// A save code has a character for each, by its place here: new stories go to the end.
export const STORY_LINES = { ...AFFAIR_LINES, ...OSTRANDERS_LINES }

/** Those that aren't answers to anything. */
export const STORY_OPENINGS: readonly StoryLineId[] = [
  ...AFFAIR_OPENINGS,
  ...OSTRANDERS_OPENINGS,
]

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
