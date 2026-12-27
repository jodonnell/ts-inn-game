import {
  AFFAIR_LINES,
  type AffairChoiceId,
  type AffairLineId,
} from "./affairLines"

import { BANK_LINES, type BankChoiceId, type BankLineId } from "./bankLines"

import { STAFF_LINES, type StaffChoiceId, type StaffLineId } from "./staffLines"

/*
 * What is said in all stories of many days. Each has its lines in a file of its own.
 */

export type StoryLineId = AffairLineId | BankLineId | StaffLineId
export type StoryChoiceId = AffairChoiceId | BankChoiceId | StaffChoiceId

export const STORY_LINES = {
  ...AFFAIR_LINES,
  ...STAFF_LINES,
  ...BANK_LINES,
}

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
