import {
  AFFAIR_LINES,
  type AffairChoiceId,
  type AffairLineId,
} from "./affairLines"

import { BANK_LINES, type BankChoiceId, type BankLineId } from "./bankLines"
import { DOT_LINES, type DotChoiceId, type DotLineId } from "./dotLines"
import {
  OSTRANDERS_LINES,
  type OstrandersChoiceId,
  type OstrandersLineId,
} from "./ostrandersLines"
import { IDA_LINES, type IdaChoiceId, type IdaLineId } from "./idaLines"

import { STAFF_LINES, type StaffChoiceId, type StaffLineId } from "./staffLines"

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

export const STORY_LINES = {
  ...AFFAIR_LINES,
  ...OSTRANDERS_LINES,
  ...STAFF_LINES,
  ...IDA_LINES,
  ...BANK_LINES,
  ...DOT_LINES,
}

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
