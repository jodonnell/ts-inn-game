import { bedOf, isInBed, isOffFeet, isRising } from "./beds"
import { MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import { getUp } from "./days"
import { keyCarriedBy } from "./keys"
import { dayOf } from "./nights"
import { patienceOf } from "./personalities"
import { shared } from "./shared"
import type { GameState, Guest, KeyHolder } from "./state"
import { starsOf } from "./stays"
import { isTalkedTo } from "./talking"
import type { World } from "./world"

/*
 * On their last morning guests go down to the desk, each at a time of their own,
 * to check out: they give their key back, pay for all their nights, and leave.
 * If nobody serves them, they leave both there in the end. Nobody is gone
 * without having paid, or pays twice, as only `payBill` has them leave a room.
 */

/** What a guest pays for all their nights in the room they have, if any. */
export const billOf = (
  { room, cameOn, checksOut }: Guest,
  { roomPrices }: Config = CONFIG,
): number => (room === null ? 0 : (checksOut - cameOn) * roomPrices[room])

/**
 * The state once a guest who checks out has paid and leaves. A player who takes
 * their key has it in hand, unless they carry another: then it goes on its hook,
 * as it does with no player. It changes nothing for anyone else.
 */
export const payBill = <
  T extends Pick<GameState, "keys" | "guests" | "payments">,
>(
  state: T,
  guestId: string,
  playerId: string | null,
  now: number,
  config: Config,
): T => {
  const { keys, guests, payments } = state
  const guest = guests.find(({ id }) => id === guestId)
  if (guest?.plan !== "checkOut" || guest.room === null) return state
  const { answer: _, ...leaving } = guest
  void _
  const { room } = guest
  const canTake =
    playerId !== null && keyCarriedBy(keys, playerId) === undefined
  const holder: KeyHolder = canTake ? { kind: "player", id: playerId } : "rack"
  return {
    ...state,
    keys: { ...keys, [room]: holder },
    guests: guests.map((each) =>
      each === guest ? { ...leaving, plan: "leave" } : each,
    ),
    payments: [
      ...payments,
      {
        ...{ guest: guestId, room, amount: billOf(guest, config) },
        ...{ stars: starsOf(guest, config), paidAt: now },
      },
    ],
  }
}

/**
 * Someone who stays, once it is time for them to go down: they get up from their
 * bed or chair, and go as soon as they stand, whatever they were about to do.
 */
const goDown = (guest: Guest, now: number): Guest => {
  const { plan, checkOutAt, doing } = guest
  if (plan !== "stay" || checkOutAt === undefined || now < checkOutAt)
    return guest
  if (isRising(doing)) return guest
  const { says: _, busyUntil: __, doing: ___, ...going } = guest
  void [_, __, ___]
  return isOffFeet(guest)
    ? { ...going, doing: getUp(isInBed(guest) ? "bed" : "desk", "toBed") }
    : { ...going, plan: "bringKey", unanswered: 0 }
}

/**
 * How much patience is gone of someone who waits to check out, after another
 * step. While somebody talks to them, or has told them to wait, they have all of
 * it, but only until check-out ends: nobody can keep them for longer.
 */
const unansweredAfter = (
  { id, answer, unanswered }: Guest,
  { players }: Pick<GameState, "players">,
  now: number,
  { checkOut }: Config,
) => {
  const isSeenTo = isTalkedTo(players, id) || answer === "told"
  const end = dayOf(now) * MINUTES_PER_DAY + checkOut.until
  return isSeenTo && now < end ? 0 : unanswered + 1
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "keys" | "payments" | "fixtures"
>
type Left = Pick<GameState, "guests" | "keys" | "payments" | "fixtures">

/** The fixtures with a room's bed as someone who has left it leaves it. */
const withBedUnmade = (
  world: World,
  fixtures: GameState["fixtures"],
  room: string,
): GameState["fixtures"] => {
  const bed = bedOf(world, room)
  return bed ? { ...fixtures, [bed.id]: { done: false, work: 0 } } : fixtures
}

const stepGuest = (
  world: World,
  state: Around,
  guest: Guest,
  config: Config,
): Around => {
  const step = state.step + 1
  const now = minutesAt(playStepAt({ ...state, step }), config)
  const withGuest = (changed: Guest): Around => ({
    ...state,
    guests: state.guests.map((each) => (each === guest ? changed : each)),
  })
  if (guest.plan === "checkOut") {
    const patience = patienceOf(guest, config)
    const gone = unansweredAfter(guest, state, now, config)
    const unanswered = Math.min(gone, patience)
    if (unanswered < patience)
      return unanswered === guest.unanswered
        ? state
        : withGuest({ ...guest, unanswered })
    // However long it was, it was too long.
    const waited = config.longWaitSteps
    const says = { line: "leavesKey", since: step } as const
    const leaving = { ...guest, unanswered, waited, says }
    return payBill(withGuest(leaving), guest.id, null, step, config)
  }
  const going = goDown(guest, now)
  if (going === guest) return state
  const { room, plan } = going
  const isEmpty =
    plan === "bringKey" &&
    !state.guests.some(
      (each) => each !== guest && each.room === room && each.plan === "stay",
    )
  return {
    ...withGuest(going),
    fixtures:
      isEmpty && room !== null
        ? withBedUnmade(world, state.fixtures, room)
        : state.fixtures,
  }
}

/**
 * The guests after a step, some of them on their way to check out, and what they
 * leave behind: the bed they slept in, and at the desk their key and the money.
 */
export const stepCheckOuts = (
  world: World,
  state: Around,
  config: Config,
): Left => {
  const { guests, keys, payments, fixtures } = state.guests.reduce<Around>(
    (current, guest) => stepGuest(world, current, guest, config),
    state,
  )
  return { guests: shared(state.guests, guests), keys, payments, fixtures }
}
