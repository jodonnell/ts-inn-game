import { stepsIn } from "../clock"
import type { Config } from "../config"
import { DIALOGUE, type ChoiceId, type LineId } from "../dialogue"
import type { GameState } from "../state"
import { isAsked, withoutTalk } from "../talking"
import { isOfStory } from "./lines"

/*
 * What players answer to the lines of stories. A talk goes on by the rules of all others, see
 * talking.ts, and what comes of an answer is up to its story.
 */

/** An answer that a player has given in this step, to whom, and to what. */
export type Answer = Readonly<{
  by: string
  guest: string
  line: LineId
  choice: ChoiceId
}>

/** All of them, from a step that began with `before`. */
export const answersIn = (before: GameState, state: GameState): Answer[] =>
  state.players.flatMap(({ id, said }) => {
    const talk = before.players.find((each) => each.id === id)?.talk
    if (!talk || said?.since !== state.step) return []
    const picked = DIALOGUE[talk.line].choices.find(
      (each) => each.id === said.choice,
    )
    if (!picked) return []
    return [{ by: id, guest: talk.guest, line: talk.line, choice: picked.id }]
  })

/**
 * The state at the end of a step, in which nobody waits for good for an answer: who has asked
 * for something in a story gives up after a while. Nor does a guest ask again what was
 * answered, or left without an answer.
 */
export const stepAsking = (
  before: GameState,
  state: GameState,
  config: Config,
): GameState => {
  const { step } = state
  const waits = stepsIn(config.phone.answerWithin, config)
  const players = state.players.map((player) => {
    const { talk } = player
    const isLeft =
      talk !== undefined &&
      isOfStory(talk.line) &&
      (DIALOGUE[talk.line].isStopped || DIALOGUE[talk.line].isByPhone) &&
      DIALOGUE[talk.line].choices.length > 0 &&
      isAsked(talk, step - waits, config)
    return isLeft ? withoutTalk(player) : player
  })
  const told = before.players.flatMap(({ id, talk }) => {
    if (!talk || !isAsked(talk, step - 1, config)) return []
    const now = players.find((each) => each.id === id)?.talk
    return now?.line === talk.line && now.since === talk.since ? [] : [talk]
  })
  const guests = state.guests.map((guest) => {
    const isOver = told.some(
      (talk) => talk.guest === guest.id && talk.line === guest.toTell,
    )
    if (!isOver) return guest
    const { toTell: _, ...others } = guest
    void _
    return others
  })
  const isSame =
    players.every((each, i) => each === state.players[i]) &&
    guests.every((each, i) => each === state.guests[i])
  return isSame ? state : { ...state, players, guests }
}
