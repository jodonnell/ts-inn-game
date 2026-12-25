import type { LineId } from "./dialogue"

/*
 * What a plumber whom nobody has called says to questions: see plumber.ts. A real one has
 * a good answer to each. A fake has one to a single question, so it takes more than that.
 */

/** What players can ask him. */
export type QuestionId = "askWhoCalled" | "askForTools" | "askWhatsWrong"

export type Plumber = Readonly<{
  isReal: boolean
  /** The question that he has a good answer to, also if he is a fake. */
  knows: QuestionId
  /**
   * The guest rooms whose toilets he still goes to, the next one first, and how many steps
   * he has worked on that. It is missing until he has set off for them.
   */
  jobs?: Readonly<{ rooms: readonly string[]; steps: number }>
}>

/** His good answers, by the question, and what a fake says in place of them. */
export const ANSWERS = {
  askWhoCalled: { good: "plumberSaysWho", fumbled: "plumberFumblesWho" },
  askForTools: { good: "plumberSaysTools", fumbled: "plumberFumblesTools" },
  askWhatsWrong: { good: "plumberSaysFault", fumbled: "plumberFumblesFault" },
} as const satisfies Record<QuestionId, Record<"good" | "fumbled", LineId>>
export const QUESTIONS = Object.keys(ANSWERS) as readonly QuestionId[]

/** What he says in place of a good answer, if he has none to it. */
export const answerOf = ({ isReal, knows }: Plumber, line: LineId): LineId => {
  const asked = QUESTIONS.find((question) => ANSWERS[question].good === line)
  return asked === undefined || isReal || asked === knows
    ? line
    : ANSWERS[asked].fumbled
}
