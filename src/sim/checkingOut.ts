import { MINUTES_PER_DAY, dayOf, timeAfter } from "./clock"
import { CONFIG, type Config } from "./config"
import { trayOf } from "./cooking"
import { headOut } from "./days"
import { canTakeKey } from "./keys"
import { isHoldingOut } from "./holdingOut"
import { withLinenUsed } from "./linen"
import { amountFor, tipFor } from "./money"
import { stepsFelt } from "./patience"
import { patienceOf } from "./personalities"
import { shared, replaced } from "./shared"
import type { GameState, Guest, KeyHolder } from "./state"
import { isStayingOn, reasonsOf, starsOf } from "./stays"
import type { World } from "./world"
import { withFilth } from "./reopening"
import { isTalkedTo } from "./standing"
import { withParting } from "./wontLeave"
import { isTrainDue, withoutTrain } from "./train"

/*
 * On their last morning guests go down to the desk, each at a time of their own,
 * to check out: they give their key back, pay for all their nights, and leave.
 * If nobody serves them, they leave both there in the end. Nobody is gone
 * without having paid, or pays twice, as only `payBill` has them leave a room.
 */

/** How many nights a guest pays for: some of those with a name have one for free. */
const nightsPaidBy = (
  { cameOn, checksOut, named: name }: Guest,
  { named }: Config,
): number =>
  Math.max(checksOut - cameOn - ((name && named[name].nightsFree) ?? 0), 0)

/** What so many nights cost a guest in a room. */
const priceOfNights = (
  { fineBed, booked, bids }: Guest,
  room: string,
  nights: number,
  { roomPrices, betterBed, bookings, troubles }: Config,
): number => {
  const perNight = roomPrices[room] + (fineBed ? betterBed.perNight : 0)
  // Who has phoned pays as they said, but as much as anybody for what they eat.
  const agreed = booked === undefined ? 100 : bookings.callers[booked].pays
  const percent = bids === room ? troubles.reservation.bidsPercent : agreed
  return Math.round((nights * perNight * percent) / 100)
}

/** What one night costs a guest in their room: nothing for who has all of them for free. */
export const nightOf = (guest: Guest, room: string, config: Config): number =>
  nightsPaidBy(guest, config) === 0 ? 0 : priceOfNights(guest, room, 1, config)

/**
 * What all the nights of a guest cost, in the room they have, if any, and what they ate,
 * less what they were paid to go. Who has offered more for it pays that: see
 * reservation.ts.
 */
export const fullPriceOf = (guest: Guest, config: Config): number => {
  const { room, ate } = guest
  const eaten = ate?.costs ?? 0
  if (room === null) return eaten
  const paidFor = nightsPaidBy(guest, config)
  const nights = priceOfNights(guest, room, paidFor, config)
  const paidToGo = guest.wontLeave === "paid" ? config.wontLeave.pays : 0
  return Math.max(0, nights - paidToGo) + eaten
}

/** What they would pay for all of it now: it goes by how happy they are. */
export const billOf = (guest: Guest, config: Config = CONFIG): number =>
  amountFor(
    ...([
      fullPriceOf(guest, config),
      starsOf(guest, config),
      config,
      guest.reviews,
    ] as const),
    reasonsOf(guest, config),
  )

/**
 * The state once a guest who checks out has paid and leaves. A player who takes
 * their key has it in hand, unless they can carry no other, have a tray, or the room is one of those kept
 * now: then it goes on its hook, as it does with no player. It changes nothing for
 * anyone else.
 */
export const payBill = <
  T extends Pick<
    GameState,
    "keys" | "players" | "guests" | "payments" | "innOwns" | "trays"
  >,
>(
  state: T,
  guestId: string,
  playerId: string | null,
  now: number,
  config: Config,
  kept: readonly string[] = [],
): T => {
  const { keys, guests, payments } = state
  const guest = guests.find(({ id }) => id === guestId)
  if (guest?.plan !== "checkOut" || guest.room === null) return state
  const { answer: _, ...leaving } = guest
  void _
  const { room } = guest
  const player = state.players.find(({ id }) => id === playerId)
  const canTake =
    player !== undefined &&
    // Which takes both hands
    trayOf(state, player.id) === undefined &&
    !kept.includes(room) &&
    canTakeKey(keys, player)
  const stars = starsOf(guest, config)
  const amount = billOf(guest, config) + tipFor(state, stars, config)
  const holder: KeyHolder = canTake ? { kind: "player", id: player.id } : "rack"
  return {
    ...state,
    keys: { ...keys, [room]: holder },
    guests: replaced(guests, guest, { ...leaving, plan: "leave" }),
    payments: [
      ...payments,
      {
        ...{ guest: guestId, room, amount, stars, paidAt: now },
        fullPrice: fullPriceOf(guest, config),
        reasons: reasonsOf(guest, config),
        ...(guest.reviews && { review: true }),
      },
    ],
  }
}

/**
 * How many minutes later than they meant to somebody goes at most, who still waits for
 * their luggage to be brought down: never past when the last of all do.
 */
const minutesForLuggage = (
  { asksDown, luggageDown }: Guest,
  checkOutAt: number,
  { luggage, checkOut }: Config,
): number => {
  if (asksDown === undefined || luggageDown) return 0
  const minuteOfDay = checkOutAt % MINUTES_PER_DAY
  return Math.max(0, Math.min(luggage.waitsFor, checkOut.to - minuteOfDay))
}

/**
 * Someone who stays, once it is time for them to go down, and they have had the breakfast
 * that they ordered, or have given up on it. What else they still want can't be brought any
 * more then, and it is as if it had come too late.
 */
const goDown = (
  guest: Guest,
  now: number,
  step: number,
  config: Config,
): Guest => {
  const { plan, checkOutAt, breakfast } = guest
  if (isHoldingOut(guest)) return guest
  if (plan !== "stay" || checkOutAt === undefined) return guest
  if (now < checkOutAt + minutesForLuggage(guest, checkOutAt, config))
    return guest
  if (breakfast) return guest
  const going = headOut(guest, "bringKey")
  if (going.plan !== "bringKey") return going
  const { wants, promised: _, ...left } = going
  void _
  const gone = {
    ...left,
    unanswered: 0,
    ...(wants && { lateWish: true as const }),
  }
  return withParting(gone, step)
}

/**
 * How much patience is gone of someone who waits to check out, after another
 * step. While somebody talks to them, or has told them to wait, they have all of
 * it, but only until check-out ends: nobody can keep them for longer.
 */
const unansweredAfter = (
  { id, answer, unanswered }: Guest,
  state: Pick<
    GameState,
    "step" | "playFrom" | "players" | "innOwns" | "fire" | "smoke"
  >,
  now: number,
  config: Config,
) => {
  const isSeenTo = isTalkedTo(state.players, id) || answer === "told"
  const end = dayOf(now, config) * MINUTES_PER_DAY + config.checkOut.until
  if (isSeenTo && now < end) return 0
  return unanswered + stepsFelt(state, config)
}

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "guests"
  | "keys"
  | "payments"
  | "innOwns"
  | "fixtures"
  | "litter"
  | "numbers"
  | "laundry"
  | "random"
  | "closedRooms"
  | "reopensOn"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
  | "mud"
  | "trays"
  | "keepsakes"
  | "fire"
  | "smoke"
>
type Left = Pick<
  GameState,
  | "guests"
  | "keys"
  | "payments"
  | "fixtures"
  | "litter"
  | "numbers"
  | "laundry"
  | "random"
  | "mud"
>

const stepGuest = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Around => {
  const step = state.step + 1
  const now = timeAfter(state, config)
  const withGuest = (changed: Guest): Around => ({
    ...state,
    guests: replaced(state.guests, guest, changed),
  })
  /** Has them leave the key and the money there. */
  const leaveUnserved = (
    line: "leavesKey" | "runsToTrain",
    unanswered: number,
  ): Around => {
    // However long it was, it was too long.
    const waited = config.longWaitSteps
    const says = { line, since: step }
    const leaving = { ...guest, unanswered, waited, says }
    return payBill(withGuest(leaving), guest.id, null, step, config)
  }
  if (guest.trainAt !== undefined) {
    const isDue = isTrainDue(guest, now)
    if (isDue && guest.plan === "bringKey")
      return withGuest(withoutTrain(guest))
    if (guest.plan === "checkOut")
      return isDue && !isTalkedTo(state.players, guest.id)
        ? leaveUnserved("runsToTrain", guest.unanswered)
        : state
  }
  if (guest.plan === "checkOut") {
    const patience = patienceOf(guest, config)
    const gone = unansweredAfter(guest, state, now, config)
    const unanswered = Math.min(gone, patience)
    if (unanswered < patience)
      return unanswered === guest.unanswered
        ? state
        : withGuest({ ...guest, unanswered })
    return leaveUnserved("leavesKey", unanswered)
  }
  const going = goDown(guest, now, step, config)
  if (going === guest) return state
  const { room, plan } = going
  const isEmpty =
    plan === "bringKey" &&
    // Theirs has been since they sat down.
    !going.wontLeave &&
    !state.guests.some(
      (each) => each !== guest && each.room === room && isStayingOn(each),
    )
  const after = withGuest(going)
  if (!isEmpty || room === null) return after
  // Some of those who have phoned leave a ruin.
  const { booked } = guest
  const leaves = booked && config.bookings.callers[booked].leaves
  return leaves
    ? withFilth(world, after, room, leaves, config)
    : withLinenUsed(world, after, room)
}

/**
 * The guests after a step, some of them on their way to check out, and what they
 * leave behind: the bed they slept in, their towels, and at the desk their key and the money.
 */
export const stepCheckOuts = (
  world: World,
  state: Around,
  config: Config,
): Left => {
  const left = state.guests.reduce<Around>(
    (current, guest) => stepGuest(world, current, guest, config),
    state,
  )
  const { keys, payments, fixtures, litter, numbers } = left
  const { laundry, random, mud } = left
  return {
    guests: shared(state.guests, left.guests),
    ...{ keys, payments, fixtures, litter, numbers, laundry, random, mud },
  }
}
