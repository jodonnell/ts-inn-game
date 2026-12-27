import { QUESTIONS } from "@/src/sim/plumberTalk"
import type { GameState, Player } from "@/src/sim/state"

/*
 * What somebody says who listens to what they are told, where the first answer isn't the best
 * one. What rooms are offered is up to the bot.
 */

/** The answers that are right whenever there are any of them. */
const RIGHT = ["giveBooked", "roomIsReady", "keepRoom"] as const

export const rightAnswer = (
  state: GameState,
  { talk }: Player,
  choices: readonly string[],
  /** What has been asked in this conversation before. */
  asked: ReadonlySet<string>,
): string | undefined => {
  const pick = (id: string) => (choices.includes(id) ? id : undefined)
  const guest = state.guests.find(({ id }) => id === talk?.guest)
  const plumber = guest?.plumber
  if (plumber) {
    const question = QUESTIONS.find((each) => pick(each) && !asked.has(each))
    if (question) return question
    // By now a fake has fumbled two of them.
    const decides = pick(plumber.isReal ? "letHimWork" : "sendHimOff")
    if (decides) return decides
  }
  return RIGHT.find((each) => pick(each))
}
