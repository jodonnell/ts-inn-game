import { todayOf } from "../clock"
import type { Config } from "../config"
import { changeHire, isHiredOn } from "../hiring"
import type { GameState } from "../state"
import type { Answer } from "./answers"
import { withCall } from "./calls"
import { beatOf, hasDone, underWay, withDeed } from "./deeds"
import { withoutTelling, withTelling } from "./staff"
import { overNextDay } from "./suits"

/*
 * The steady work that somebody offers Lyle. He tells players of it, who pay him more, let
 * him go or have Sally talk to him. If they do nothing, he takes it.
 */

const CALLS = ["vanManOffers", "pellOffers"] as const

/** Whether Gordon Pell still has his house, his business and a wife who has heard nothing. */
const isPellAbout = (state: Pick<GameState, "stories">) =>
  beatOf(state, "affair-1") !== undefined &&
  beatOf(state, "affair-5-told") === undefined

/** The state in which somebody phones to ask for him. */
export const startOffer = (state: GameState): GameState =>
  withCall(state, isPellAbout(state) ? "pellOffers" : "vanManOffers", 0)

/** The state in which this is his last day, whether or not he was let go already. */
const withNotice = (state: GameState, config: Config): GameState => {
  const today = todayOf(state, config)
  const left = withDeed(state, "sally-4", "leaves")
  return isHiredOn(state, today + 1)
    ? { ...left, handyman: changeHire(left, today) }
    : left
}

/** The state after an answer to one of the two about it, if it was one. */
export const answerInOffer = (
  state: GameState,
  { line, choice }: Answer,
  config: Config,
): GameState => {
  if (line === "sallyHearsKindly")
    return withDeed(withoutTelling(state, "sally"), "sally-4", "sallySpoke")
  if (line === "sallyHearsCoolly")
    return withTelling(
      withoutTelling(state, "sally"),
      ...(["lyle", "lyleStillHasOffer"] as const),
    )
  if (line !== "lyleHasOffer" && line !== "lyleStillHasOffer") return state
  const told = withoutTelling(state, "lyle")
  if (choice === "letHimGo") return withNotice(told, config)
  if (choice === "askSally") {
    const isKind = hasDone(state, "sally-2", "sallyTold")
    const line = isKind ? "sallyHearsKindly" : "sallyHearsCoolly"
    return withTelling(told, "sally", line)
  }
  const { handyman } = told
  if (!handyman) return told
  const raised = todayOf(state, config)
  const paid = withDeed(told, "sally-4", "raised")
  return { ...paid, handyman: { ...handyman, raised } }
}

/** The day of the offer: once nobody phones any more Lyle has something to say. */
export const stepOffer = (state: GameState, config: Config): GameState => {
  const beat = underWay(state, "sally-4")
  if (!beat) return state
  const { calls, tells } = state.stories!
  const isDecided = beat.did.length > 0
  const isTold = isDecided || tells?.lyle || tells?.sally
  const isOnPhone = calls?.some(({ line }) => CALLS.some((id) => id === line))
  const asks =
    isTold || isOnPhone ? state : withTelling(state, "lyle", "lyleHasOffer")
  return overNextDay(asks, "sally-4", config, (over) => {
    const quiet = withoutTelling(over)
    return isDecided ? quiet : withNotice(quiet, config)
  })
}
