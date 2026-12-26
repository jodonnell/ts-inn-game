import { roomBookedFor } from "./booked"
import type { Config } from "./config"
import type { SaidId } from "./dialogue"
import { isHad, isTaken } from "./freeRooms"
import { keysCarriedBy } from "./keys"
import { nearest } from "./reach"
import { replaced } from "./shared"
import { isWaitingSeated } from "./standing"
import type { GameState, Guest } from "./state"
import type { Place, Rect } from "./world"

/*
 * Whose a key is that a player brings to the desk, with several who wait there. It is for who
 * was promised one, and of several for who was told first. Who has booked a certain room, or
 * has it promised by a story, gets the key of that one, and no other while somebody else wants
 * it. A player still chooses among them, by who they stand right before or talk to.
 */

/** What tells who can have which key. */
export type Handover = Pick<
  GameState,
  "keys" | "guests" | "closedRooms" | "bookings" | "wrongHook"
>

/** Whether somebody waits for a key that a player has promised them. */
export const isPromisedKey = ({ plan, answer, promisedKey }: Guest): boolean =>
  // Who complains may only have been told that their own room is seen to.
  answer === "given" && (plan === "wait" || promisedKey !== undefined)

/** The answers that promise somebody the key of a room, and not that their own is seen to. */
const PROMISES: readonly SaidId[] = [
  ...(["weHaveRoom", "cleanFirst", "giveBooked", "sellRoom"] as const),
  ...(["rightAway", "offerInstead", "offerOther"] as const),
]

/** The guests once one of them was answered with this, which may promise them a key from now on. */
export const promiseKey = <T extends Pick<GameState, "guests">>(
  state: T,
  guestId: string,
  choice: SaidId | undefined,
  since: number,
): T => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (guest?.answer !== "given") return state
  const { promisedKey, ...unpromised } = guest
  const isPromise = choice !== undefined && PROMISES.includes(choice)
  const isTakenBack = choice === "getItReady"
  if (promisedKey === undefined ? !isPromise : !isTakenBack) return state
  const waits: Guest =
    promisedKey === undefined ? { ...guest, promisedKey: since } : unpromised
  return { ...state, guests: replaced(state.guests, guest, waits) }
}

/** Whether a guest wants a room, and could have this one with its key. */
const canHave = (
  { guests, closedRooms, bookings }: Handover,
  guest: Guest,
  room: string,
  kept: readonly string[],
): boolean => {
  const { plumber, plan, claims, reserves, id } = guest
  if (plumber) return false
  if (plan !== "wait" && plan !== "complain" && !isWaitingSeated(guest))
    return false
  const theirs = roomBookedFor({ bookings }, id) ?? reserves
  return (
    // Who has booked one takes no other, unless they have sat in for it.
    (!claims || claims.sitsIn || claims.room === room) &&
    (!kept.includes(room) || room === theirs) &&
    !closedRooms.includes(room) &&
    !(claims?.room === room ? isHad(guests, room) : isTaken(guests, room))
  )
}

/** Whether this very room is the one that a guest has booked, or was sold. */
const isTheirs = ({ bookings }: Handover, guest: Guest, room: string) =>
  room === roomBookedFor({ bookings }, guest.id) ||
  room === guest.reserves ||
  room === guest.claims?.room ||
  room === guest.bids

/** Whether a guest wants a certain room, which they may still get, and not this one. */
const wantsAnother = (
  state: Handover,
  guest: Guest,
  room: string,
  kept: readonly string[],
) => {
  const { bookings, guests, closedRooms } = state
  const { id, reserves, bids } = guest
  // Once it is sold it isn't kept for who has reserved it.
  const reserved = reserves && kept.includes(reserves) ? reserves : undefined
  const own = roomBookedFor({ bookings }, id) ?? reserved ?? bids
  return (
    own !== undefined &&
    own !== room &&
    !closedRooms.includes(own) &&
    !isTaken(guests, own, id)
  )
}

/** How good a claim a guest has to a key that they can have: the lower, the better. */
const rankOf = (
  state: Handover,
  guest: Guest,
  room: string,
  kept: readonly string[],
): number => {
  if (isTheirs(state, guest, room)) return isPromisedKey(guest) ? 0 : 1
  if (wantsAnother(state, guest, room, kept)) return 4
  return isPromisedKey(guest) ? 2 : 3
}
/** From this rank on nobody has told them that they get it. */
const UNPROMISED = 3

/** The keys that a player carries and this guest could have, those meant for them first. */
const fittingKeys = (
  state: Handover,
  playerId: string,
  guest: Guest,
  kept: readonly string[],
): readonly string[] => {
  const carried = keysCarriedBy(state.keys, playerId)
  const fitting = carried.filter((room) => canHave(state, guest, room, kept))
  if (fitting.length < 2) return fitting
  const isAnothers = (room: string) =>
    state.guests.some(
      (each) =>
        each.id !== guest.id &&
        isTheirs(state, each, room) &&
        canHave(state, each, room, kept),
    )
  const order = (room: string) =>
    isTheirs(state, guest, room) ? 0 : isAnothers(room) ? 2 : 1
  return fitting.toSorted((one, other) => order(one) - order(other))
}

/** Whether a player carries any key that a guest could have, whoever it is for. */
export const hasKeyFor = (
  state: Handover,
  playerId: string,
  guestId: string,
  kept: readonly string[] = [],
): boolean => {
  const guest = state.guests.find(({ id }) => id === guestId)
  return !!guest && fittingKeys(state, playerId, guest, kept).length > 0
}

/**
 * The room whose key a player's tap at a guest would give them: one that the player carries, if
 * the guest wants a room, which nobody has, and is neither closed nor kept for anybody else.
 * Who hasn't been told yes gets none that somebody else was promised. That goes by the key, also
 * if it hung on the hook of another: see `hookWith`.
 */
export const keyToGive = (
  state: Handover,
  playerId: string,
  guestId: string,
  kept: readonly string[] = [],
): string | null => {
  const guest = state.guests.find(({ id }) => id === guestId)
  if (!guest) return null
  const isFree = (room: string) =>
    isPromisedKey(guest) ||
    // Nobody brings it to a seat by mistake.
    isWaitingSeated(guest) ||
    !state.guests.some(
      (each) =>
        each.id !== guestId &&
        isPromisedKey(each) &&
        canHave(state, each, room, kept) &&
        rankOf(state, each, room, kept) < UNPROMISED,
    )
  return fittingKeys(state, playerId, guest, kept).find(isFree) ?? null
}

/** Those who were told first come first. A save from before that was kept has no step of it. */
const byWhenTold = (one: Guest, other: Guest): number =>
  (one.promisedKey ?? -1) - (other.promisedKey ?? -1) ||
  (other.kept ?? 0) - (one.kept ?? 0)

/** Whether a player stands right before somebody, and so means them. */
export const isRightBefore = (
  { x }: Place,
  guest: Pick<Guest, "place">,
  { guestSize }: Config,
): boolean => Math.abs(x - guest.place.x) <= guestSize / 4

/** A guest whom a player can reach from where they stand. */
type Reached = Rect & Readonly<{ tap: Readonly<{ guest: string }> }>

/**
 * The one of those in reach who is to get a key of a player's, or undefined if none of them has
 * been promised any: then it is for whomever the player goes to.
 */
export const whoGetsKey = <T extends Reached>(
  state: Handover,
  { id, place }: Readonly<{ id: string; place: Place }>,
  reached: readonly T[],
  kept: readonly string[],
  config: Config,
  /** Whom they talk to, if they do. */
  talksTo?: string,
): T | undefined => {
  if (keysCarriedBy(state.keys, id).length === 0) return undefined
  const able = reached.flatMap((each) => {
    const guest = state.guests.find((one) => one.id === each.tap.guest)
    const room = guest && keyToGive(state, id, guest.id, kept)
    if (!guest || !room) return []
    const rank = rankOf(state, guest, room, kept)
    return [{ ...each, each, guest, rank }]
  })
  const meant = able.filter(({ guest }) => isRightBefore(place, guest, config))
  const partner = able.find(({ guest }) => guest.id === talksTo)
  const chosen = nearest(place, meant) ?? partner
  if (chosen) return chosen.each
  const best = Math.min(...able.map(({ rank }) => rank))
  const first = able.filter(({ rank }) => rank === best)
  if (best === 0 || best === 2)
    return first.toSorted((a, b) => byWhenTold(a.guest, b.guest))[0].each
  // Who wants a certain room doesn't get in the way of who takes any.
  const isAnyElse = best === 1 || able.some(({ rank }) => rank > best)
  return isAnyElse ? nearest(place, first)?.each : undefined
}
