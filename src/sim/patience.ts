import { stepsIn } from "./clock"
import type { Config } from "./config"
import { FIRST_GUEST, isFirstWaiting } from "./firstGuest"
import type { Around } from "./guests"
import { patienceOf } from "./personalities"
import type { GameState, Guest } from "./state"
import { isAtFrontDesk, isTalkedTo } from "./standing"

/*
 * How guests wait at the desk, and leave once they have had enough of it.
 */

/**
 * The guest, who may have waited at the desk for another step: for a room, to
 * have a complaint settled, or to check out. That counts from when somebody has first talked to
 * them, so the opening scene doesn't, and never while somebody does.
 */
export const stepWait = (
  guest: Guest,
  { players }: Around,
  { longWaitSteps }: Config,
): Guest => {
  const { id, waited } = guest
  if (isTalkedTo(players, id))
    return waited === null ? { ...guest, waited: 0 } : guest
  return isAtFrontDesk(guest) && waited !== null && waited < longWaitSteps
    ? { ...guest, waited: waited + 1 }
    : guest
}

/** A guest who has had enough, and leaves without a room, or a plumber, who helps himself. */
const giveUp = (
  { answer: _, kept: __, ...guest }: Guest,
  step: number,
): Guest => {
  void [_, __]
  const since = step + 1
  if (guest.plumber) {
    const says = { line: "plumberHelpsHimself", since } as const
    return { ...guest, plan: "plumb", says }
  }
  const says = { line: "givesUp", since } as const
  return { ...guest, plan: "leave", room: null, wrong: null, says }
}

/**
 * The guest, who may have stood at the desk for another step while nobody talked
 * to them. Once they have had enough, they leave: soon if they want a room and
 * have no answer, and much later if they were promised one, were told that
 * somebody will be right with them, or complain. The first guest has
 * nowhere else to go, and stays however long it takes.
 */
export const losePatience = (
  guest: Guest,
  { players, step }: Around,
  config: Config,
): Guest => {
  const { id, plan, answer } = guest
  if (plan !== "wait" && plan !== "complain") return guest
  if (guest.bitten) return guest
  if (isTalkedTo(players, id)) return guest
  if (plan === "complain" || answer === "given" || answer === "told") {
    // As for `waited`, not before somebody has talked to them.
    if (guest.waited === null || id === FIRST_GUEST) return guest
    const kept = (guest.kept ?? 0) + 1
    return kept < stepsIn(config.keptWaitingMinutes, config)
      ? { ...guest, kept }
      : giveUp(guest, step)
  }
  const patience = patienceOf(guest, config)
  const unanswered = Math.min(guest.unanswered + 1, patience)
  const waiting =
    unanswered === guest.unanswered ? guest : { ...guest, unanswered }
  return unanswered < patience || isFirstWaiting(guest)
    ? waiting
    : giveUp(waiting, step)
}

/** The keys, with those on the rack again whose guests have just given up. */
export const withKeysLeft = (
  keys: GameState["keys"],
  before: readonly Guest[],
  after: readonly Guest[],
): GameState["keys"] =>
  before.reduce(
    (left, { room }, i) =>
      room !== null && after[i].room === null
        ? { ...left, [room]: "rack" }
        : left,
    keys,
  )
