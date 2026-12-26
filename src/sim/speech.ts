import type { Config } from "./config"
import { type LineId, DIALOGUE } from "./dialogue"
import type { Guest, Player } from "./state"

/*
 * How long what somebody says stays over their head.
 */

/**
 * How many steps a sentence this many characters long stays, as it types out
 * and is read: for the rules and the words over a head alike.
 */
export const sentenceSteps = (length: number, { sentence }: Config) =>
  sentence.steps + sentence.stepsPerCharacter * length

/** How many steps it takes to say a line to its end. */
export const lineSteps = (line: LineId, config: Config): number =>
  Math.ceil(
    DIALOGUE[line].sentences.reduce(
      (sum, each) => sum + sentenceSteps(each, config),
      0,
    ),
  )

/** Whether a line said since some step has been said to its end by another. */
export const isSaidBy = (
  { line, since }: NonNullable<Guest["says"]>,
  step: number,
  config: Config,
) => step >= since + lineSteps(line, config)

/** A guest without what they said, if it is one of these lines and said to its end. */
export const withoutSaid = (
  guest: Guest,
  lines: readonly LineId[],
  step: number,
  config: Config,
): Guest => {
  // Most say nothing of these at most times, and many rules ask.
  if (guest.says === undefined || !lines.includes(guest.says.line)) return guest
  if (!isSaidBy(guest.says, step, config)) return guest
  const { says: _, ...silent } = guest
  void _
  return silent
}

/**
 * Someone whose answer has been over their head for long enough by the step
 * after `step` has it no more.
 */
export const hushed = (player: Player, step: number, config: Config) => {
  const { said, ...rest } = player
  return said && step + 1 >= said.since + config.answerSteps ? rest : player
}
