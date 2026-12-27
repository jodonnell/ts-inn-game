import { BANK_LINES, type BankChoiceId, type BankLineId } from "./bankLines"

/*
 * What is said in all stories of many days. Each has its lines in a file of its own.
 */

export type StoryLineId = BankLineId
export type StoryChoiceId = BankChoiceId

export const STORY_LINES = {
  ...BANK_LINES,
}

/** Whether a line is one of these. */
export const isOfStory = (line: string): line is StoryLineId =>
  Object.hasOwn(STORY_LINES, line)
