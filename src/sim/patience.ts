import { stepsIn } from "./clock"
import { isClaimant } from "./claims"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { FIRST_GUEST, isFirstWaiting } from "./firstGuest"
import type { Around } from "./guests"
import { patienceOf } from "./personalities"
import { withoutBooking } from "./setOff"
import { isOverIt, isSitIn, stepUndecided } from "./sitIn"
import type { GameState, Guest } from "./state"
import { isAtFrontDesk, isTalkedTo } from "./standing"
import { hasUpgrade, type Equipped } from "./upgrades"

/*
 * How guests wait at the desk, and leave once they have had enough of it. With a sofa in
 * the lobby the time seems shorter to them: only some of the steps count.
 */

/** Whether another step of waiting counts for guests, and seems long to them. */
export const isWaitFelt = (
  state: Equipped & Pick<GameState, "step">,
  { innShop }: Config,
): boolean => {
  if (!hasUpgrade(state, "lobbySofa")) return true
  const countedBy = (step: number) =>
    Math.floor((step * 100) / (100 + innShop.lobbySofa.percentLonger))
  return countedBy(state.step + 1) > countedBy(state.step)
}

/**
 * The guest, who may have waited at the desk for another step: for a room, to
 * have a complaint settled, or to check out. That counts from when somebody has first talked to
 * them, so the opening scene doesn't, and never while somebody does.
 */
export const stepWait = (
  guest: Guest,
  around: Around,
  config: Config,
): Guest => {
  const { players } = around
  const { longWaitSteps } = config
  const { id, waited } = guest
  if (isTalkedTo(players, id))
    return waited === null ? { ...guest, waited: 0 } : guest
  return isAtFrontDesk(guest) &&
    waited !== null &&
    waited < longWaitSteps &&
    isWaitFelt(around, config)
    ? { ...guest, waited: waited + 1 }
    : guest
}

/** A guest who has had enough, and leaves without a room, or a plumber, who helps himself. */
const giveUp = (
  guest: Guest,
  step: number,
  line: LineId = "givesUp",
): Guest => {
  const since = step + 1
  if (guest.plumber) {
    const says = { line: "plumberHelpsHimself", since } as const
    return { ...guest, plan: "plumb", says }
  }
  return {
    ...{ ...withoutBooking(guest), plan: "leave" },
    ...{ room: null, wrong: null, says: { line, since } },
  }
}

/**
 * The guest, who may have stood at the desk for another step while nobody talked
 * to them. Once they have had enough, they leave: soon if they want a room and
 * have no answer, and much later if they were promised one, were told that
 * somebody will be right with them, or complain. The first guest has
 * nowhere else to go, and stays however long it takes. Those who have booked the same room
 * sit in at last, and until the evening: see sitIn.ts.
 */
export const losePatience = (
  guest: Guest,
  around: Around,
  config: Config,
): Guest => {
  const { players, step, guests } = around
  const { id, plan, answer } = guest
  if (plan !== "wait" && plan !== "complain") return guest
  if (guest.bitten) return guest
  // Also with somebody who only stands there and never answers them
  if (isOverIt(guest, around, config)) return giveUp(guest, step, "endsSitIn")
  if (isTalkedTo(players, id) || !isWaitFelt(around, config)) return guest
  if (guest.claims?.sitsIn) return guest
  if (isClaimant(guest) && answer !== "given")
    return stepUndecided(guest, config)
  if (plan === "complain" || answer === "given" || answer === "told") {
    // As for `waited`, not before somebody has talked to them.
    if (guest.waited === null || id === FIRST_GUEST) return guest
    const kept = (guest.kept ?? 0) + 1
    return kept < stepsIn(config.keptWaitingMinutes, config)
      ? { ...guest, kept }
      : giveUp(guest, step)
  }
  const patience = patienceOf(guest, config)
  const wears = isSitIn(guests) ? config.troubles.doubleBooked.wears : 1
  const unanswered = Math.min(guest.unanswered + wears, patience)
  const waiting =
    unanswered === guest.unanswered ? guest : { ...guest, unanswered }
  return unanswered < patience || isFirstWaiting(guest)
    ? waiting
    : giveUp(waiting, step)
}

/** The keys, with those on the rack again whose guests have just given up, or are back
 * from the room of somebody else. */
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
