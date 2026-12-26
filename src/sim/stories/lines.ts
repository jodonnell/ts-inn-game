import {
  AFFAIR_LINES,
  AFFAIR_OPENINGS,
  type AffairChoiceId,
  type AffairLineId,
} from "./affairLines"

import {
  BANK_LINES,
  BANK_OPENINGS,
  type BankChoiceId,
  type BankLineId,
} from "./bankLines"
import {
  DOT_LINES,
  DOT_OPENINGS,
  type DotChoiceId,
  type DotLineId,
} from "./dotLines"
import {
  OSTRANDERS_LINES,
  OSTRANDERS_OPENINGS,
  type OstrandersChoiceId,
  type OstrandersLineId,
} from "./ostrandersLines"
import {
  IDA_LINES,
  IDA_OPENINGS,
  type IdaChoiceId,
  type IdaLineId,
} from "./idaLines"

import {
  STAFF_LINES,
  STAFF_OPENINGS,
  type StaffChoiceId,
  type StaffLineId,
} from "./staffLines"

/*
 * What is said in all stories of many days. Each has its lines in a file of its own.
 */

export type StoryLineId =
  | AffairLineId
  | BankLineId
  | DotLineId
  | IdaLineId
  | OstrandersLineId
  | StaffLineId
export type StoryChoiceId =
  | AffairChoiceId
  | BankChoiceId
  | DotChoiceId
  | IdaChoiceId
  | OstrandersChoiceId
  | StaffChoiceId

// A save code has a character for each, by its place here: new stories go to the end.
export const STORY_LINES = {
  ...AFFAIR_LINES,
  ...OSTRANDERS_LINES,
  ...STAFF_LINES,
  ...IDA_LINES,
  ...BANK_LINES,
  ...DOT_LINES,
}

/** Those that aren't answers to anything. */
export const STORY_OPENINGS: readonly StoryLineId[] = [
  ...AFFAIR_OPENINGS,
  ...OSTRANDERS_OPENINGS,
  ...STAFF_OPENINGS,
  ...IDA_OPENINGS,
  ...BANK_OPENINGS,
  ...DOT_OPENINGS,
]

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
