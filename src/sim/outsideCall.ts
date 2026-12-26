import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { isOnPhone } from "./phone"
import { shared } from "./shared"
import type { GameState, Phone } from "./state"
import { isAsked, withoutTalk } from "./talking"

/*
 * Calls of somebody who is no guest, as whose shoe it is: see stepShoe.ts. They are by the
 * rules of those of guests, see phone.ts, and come between them, once the line is free.
 */

/** Who rings, and how often. */
type Caller = Readonly<{
  id: string
  /** They ring up to so often, so many minutes after nobody heard them out, */
  tries: number
  again: number
  /** and never from so many minutes after midnight on. */
  until: number
  /** They ring again until they have been given an answer, and not only heard out. */
  isToBeAnswered?: boolean
}>

/** From when on they ring, and how often nobody has heard them out. */
export type Ringing = Readonly<{ ringsAt?: number; missed?: number }>

type Line = Pick<GameState, "phone" | "players">

/** Whether they ring, or are on the phone with somebody. */
export const isOnLine = ({ phone, players }: Line, id: string) =>
  phone.rings?.by === id || players.some(({ talk }) => talk?.guest === id)

/**
 * The line at the end of a step, which began with `before`, and how it stands with the
 * call: they still ring or are to, somebody has just heard them out, or they give up.
 */
export const stepOutsideCall = (
  { id, tries, again, until, isToBeAnswered }: Caller,
  { ringsAt, missed = 0 }: Ringing,
  before: GameState,
  state: GameState,
  config: Config,
): Readonly<{ phone: Phone; call: Ringing | "heard" | "givesUp" }> => {
  const { step, players } = state
  const now = timeOf(state, config)
  const ringing: Ringing = {
    ...(ringsAt !== undefined && { ringsAt }),
    ...(missed > 0 && { missed }),
  }
  const { rings, ...silent }: Phone = state.phone
  const theirs = rings?.by === id ? rings : undefined
  const isOver =
    theirs && step >= theirs.since + stepsIn(config.phone.ringMinutes, config)
  const phone: Phone = isOver ? silent : state.phone
  const talk = players.find((player) => player.talk?.guest === id)?.talk
  if (talk && !isToBeAnswered && isAsked(talk, step, config))
    return { phone, call: "heard" }
  if (isOnLine({ players, phone }, id)) return { phone, call: ringing }
  // Nobody has heard them out.
  if (isOnLine(before, id)) {
    const next = { missed: missed + 1, ringsAt: Math.floor(now) + again }
    return { phone, call: next.missed < tries ? next : "givesUp" }
  }
  const midnight = dayOf(now, config) * MINUTES_PER_DAY
  if (now >= midnight + until) return { phone, call: "givesUp" }
  const isFree =
    !phone.rings &&
    !players.some(isOnPhone) &&
    !state.guests.some(({ onCall }) => onCall) &&
    !state.guests.some(({ plan }) => plan === "wait")
  return isFree && now >= (ringsAt ?? 0)
    ? { phone: { ...phone, rings: { by: id, since: step } }, call: ringing }
    : { phone, call: ringing }
}

/** The players, with whoever gave them no answer off the phone, once they have asked. */
export const hungUpBy = (
  id: string,
  { players, step }: Pick<GameState, "players" | "step">,
  config: Config,
): GameState["players"] => {
  const waits = stepsIn(config.phone.answerWithin, config)
  return shared(
    players,
    players.map((player) =>
      player.talk?.guest === id &&
      DIALOGUE[player.talk.line].choices.length > 0 &&
      isAsked(player.talk, step - waits, config)
        ? withoutTalk(player)
        : player,
    ),
  )
}
