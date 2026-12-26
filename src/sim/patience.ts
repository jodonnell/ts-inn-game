import { stepsIn } from "./clock"
import { isClaimant } from "./claims"
import { isForTwo } from "./company"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isFireLow } from "./fire"
import { FIRST_GUEST, isFirstWaiting } from "./firstGuest"
import type { Around } from "./guests"
import { patienceOf } from "./personalities"
import { withoutBooking } from "./setOff"
import { isFlueBlocked } from "./smoke"
import { isOverIt, isSitIn, stepUndecided } from "./sitIn"
import type { GameState, Guest } from "./state"
import { isAtFrontDesk, isTalkedTo } from "./standing"
import { hasUpgrade, type Equipped } from "./upgrades"

/*
 * How guests wait at the desk, and leave once they have had enough of it. With a sofa in
 * the lobby, or a good fire, the time seems shorter to them: only some of the steps count.
 * With two players there it seems longer: see company.ts.
 */

/**
 * As how many steps another step of waiting counts for guests: one, but some count for
 * nothing with a sofa or while the fire burns well, unless its chimney is blocked, and
 * some for two while two players are there.
 */
export const stepsFelt = (
  state: Equipped &
    Pick<GameState, "step" | "players" | "playFrom" | "fire" | "smoke">,
  config: Config,
): number => {
  const { fire, innShop, forTwo } = config
  const longer =
    (hasUpgrade(state, "lobbySofa") ? innShop.lobbySofa.percentLonger : 0) +
    (isFireLow(state, config) || isFlueBlocked(state) ? 0 : fire.percentLonger)
  const faster = isForTwo(state, config) ? forTwo.waitsFaster : 0
  const countedBy = (step: number) =>
    Math.floor((step * (100 + faster)) / (100 + longer))
  return countedBy(state.step + 1) - countedBy(state.step)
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
  const felt = stepsFelt(around, config)
  if (isTalkedTo(players, id))
    return waited === null ? { ...guest, waited: 0 } : guest
  return isAtFrontDesk(guest) &&
    waited !== null &&
    waited < longWaitSteps &&
    felt > 0
    ? { ...guest, waited: Math.min(waited + felt, longWaitSteps) }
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
    return { ...withoutBooking(guest), plan: "plumb", says }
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
  const felt = stepsFelt(around, config)
  if (isTalkedTo(players, id) || felt === 0) return guest
  if (guest.claims?.sitsIn) return guest
  if (isClaimant(guest) && answer !== "given")
    return stepUndecided(guest, config)
  if (plan === "complain" || answer === "given" || answer === "told") {
    // As for `waited`, not before somebody has talked to them.
    if (guest.waited === null || id === FIRST_GUEST) return guest
    const kept = (guest.kept ?? 0) + felt
    return kept < stepsIn(config.keptWaitingMinutes, config)
      ? { ...guest, kept }
      : giveUp(guest, step)
  }
  const patience = patienceOf(guest, config)
  const wears = isSitIn(guests) ? config.troubles.doubleBooked.wears : 1
  const unanswered = Math.min(guest.unanswered + wears * felt, patience)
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
