import type { Config } from "./config"
import {
  allHeldOf,
  firstFree,
  hasRoomFor,
  heldOf,
  without,
  type Carriables,
  type Carrier,
} from "./loose"
import { withChanged } from "./shared"
import type { GameState, Towels } from "./state"
import { bringTo, withWishGranted } from "./wishes"
import type { Litter, Place, Rect, World } from "./world"

/*
 * Towels. Each room has its own, which hang on the rail of its bathroom. Those of a guest
 * who has checked out are used: a player takes them off, which leaves the rail empty, and
 * hangs clean ones there from the shelf in the supply closet. The used ones go in the
 * wash: see laundry.ts.
 *
 * Guests ask for one more on the phone, too. A player takes that from the same shelf, and
 * brings it to whoever asked. It is with the used ones of their room later.
 *
 * The state keeps all that are neither in a room nor in the laundry, in hand or lying
 * where somebody put them down: see litter.ts. Those that were taken together stay so.
 */

/** The id of all towels that can be in hand or on a floor at once: more for each room of a wing. */
export const towelIdsOf = (
  { wings = {}, guestRooms }: World,
  { towel }: Config,
): readonly string[] => {
  const more = Object.values(wings)
    .flatMap((wing) => wing.guestRooms)
    .filter((room) => Object.hasOwn(guestRooms, room)).length
  return Array.from(
    { length: towel.mostOut + more },
    (_, i) => `towel-${i + 1}`,
  )
}

type Loose = Pick<GameState, "towels">

/** The towels that a player has in hand, if any, with their id. */
export const towelsOfPlayer = (
  { towels }: Loose,
  playerId: string,
): readonly [string, Towels] | undefined => heldOf(towels, playerId)

/** All the towels like this that a player has in hand: several lots in a basket. */
export const towelsLike = (
  { towels }: Loose,
  playerId: string,
  is: Towels["is"],
): (readonly [string, Towels])[] =>
  allHeldOf(towels, playerId).filter(([, held]) => held.is === is)

/** How many towels these are. */
export const countOf = (all: readonly (readonly [string, Towels])[]): number =>
  all.reduce((sum, [, { count }]) => sum + count, 0)

/** Whether a player has a clean towel in hand, for a guest or a rail. */
export const hasTowel = (state: Loose, playerId: string): boolean =>
  towelsLike(state, playerId, "clean").length > 0

/** The first id there is for more of them, if there is any. */
export const nextTowelId = (
  world: World,
  { towels }: Loose,
  config: Config,
): string | undefined => firstFree(towelIdsOf(world, config), towels)

/** What a tap at their shelf does. */
export type ShelfTap =
  Readonly<{ kind: "takeTowel" }> | Readonly<{ kind: "returnTowel" }>
/** What a tap with a towel in hand does by the guest who wants it, */
export type GiveTap = Readonly<{ kind: "giveTowel"; guest: string }>
/** or at the bed in their room, by its id, while they sleep or are out. */
export type LeaveTap = Readonly<{
  kind: "leaveTowel"
  guest: string
  bed: string
}>
/** What one without any towels does at a rail with used ones, by the room it is in. */
export type TakeUsedTap = Readonly<{ kind: "takeUsedTowels"; room: string }>
/** What one with clean ones does at an empty rail, */
export type HangTap = Readonly<{ kind: "hangTowels"; room: string }>
/** and with others: nothing. */
export type NeedsTowelsTap = Readonly<{ kind: "needsTowels"; room: string }>
export type TowelTap = ShelfTap | GiveTap | LeaveTap | TakeUsedTap | HangTap

/** The towels that belong on the rail of a bathroom, and the guest room they are of. */
const ownOf = (
  { rooms, guestRooms }: World,
  bathroom: string,
): Readonly<{ rail: Rect; room: string; own: Litter }> | undefined => {
  const { rail } = rooms[bathroom]
  const room = Object.keys(guestRooms).find(
    (each) => guestRooms[each].bathroom === bathroom,
  )
  if (!rail || room === undefined) return undefined
  const own = rooms[room].litter.find(({ kind }) => kind === "towels")
  return own && { rail, room, own }
}

/** Whether the rail of a bathroom wants clean towels, as it has none. */
export const isRailBare = (
  world: World,
  { litter }: Pick<GameState, "litter">,
  bathroom: string,
): boolean => {
  const own = ownOf(world, bathroom)?.own
  return own !== undefined && litter[own.id].kind === "inWash"
}

/**
 * The rail of a room if it is empty, with what a tap there does with towels in hand, of
 * which any are clean or not.
 */
export const hangingIn = (
  world: World,
  state: Pick<GameState, "litter">,
  isAnyClean: boolean,
  room: string,
): (Rect & Readonly<{ tap: HangTap | NeedsTowelsTap }>)[] => {
  const { rail } = world.rooms[room]
  if (!rail || !isRailBare(world, state, room)) return []
  return [
    {
      ...rail,
      tap: { kind: isAnyClean ? "hangTowels" : "needsTowels", room },
    },
  ]
}

/** The rail of a room if it has used towels, with the tap that takes them off. */
export const usedOnRailIn = (
  world: World,
  { litter }: Pick<GameState, "litter">,
  room: string,
): (Rect & Readonly<{ tap: TakeUsedTap }>)[] => {
  const found = ownOf(world, room)
  return found && litter[found.own.id].kind === "used"
    ? [{ ...found.rail, tap: { kind: "takeUsedTowels", room } }]
    : []
}

/**
 * The state once the guests of a room are gone for good: its towels are used, and on the
 * rail, unless a player has them in hand. If it never got clean ones, the towel that they
 * were brought there is left, if any.
 */
export const withTowelsUsed = <T extends Pick<GameState, "litter" | "laundry">>(
  { rooms }: World,
  state: T,
  room: string,
): T => {
  const own = rooms[room].litter.find(({ kind }) => kind === "towels")
  if (!own) return state
  const { litter, laundry } = state
  const { kind } = litter[own.id]
  const used = { ...litter, [own.id]: { kind: "used" } as const }
  if (kind === "putAway" || kind === "floor") return { ...state, litter: used }
  const { [room]: lent = 0, ...others } = laundry.lent
  if (kind !== "inWash" || lent === 0) return state
  // One of those counts as the room's own from now on.
  const left = lent > 1 ? { ...others, [room]: lent - 1 } : others
  return { ...state, litter: used, laundry: { ...laundry, lent: left } }
}

/** What a tap with a towel in hand would do for a guest: see `bringTo`. */
export const bringTapOf = (
  world: World,
  state: Pick<GameState, "guests">,
  place: Place,
  config: Config,
): GiveTap | LeaveTap | null => {
  const to = bringTo(world, state, place, "towel", config)
  if (!to) return null
  const { guest, bed } = to
  return bed === undefined
    ? { kind: "giveTowel", guest }
    : { kind: "leaveTowel", guest, bed }
}

/** The towels once a player has parted with one of the clean ones they have in hand. */
const withoutOneOf = (
  towels: GameState["towels"],
  playerId: string,
): GameState["towels"] => {
  const [[id, held] = []] = towelsLike({ towels }, playerId, "clean")
  if (id === undefined || !held) return towels
  const { count } = held
  return count > 1
    ? { ...towels, [id]: { ...held, count: count - 1 } }
    : without(towels, id)
}

/**
 * The state after a player's tap with a towel or for one, in the step after
 * `step`. It changes nothing if someone settled before them has brought one, or
 * taken the last.
 */
export const tapTowel = <
  T extends Carriables & Pick<GameState, "guests" | "laundry">,
>(
  world: World,
  state: T,
  tap: TowelTap,
  by: Carrier,
  step: number,
  config: Config,
): T => {
  const { towels, guests, laundry, litter } = state
  const { id: playerId } = by
  const taken = (is: Towels["is"], count: number): GameState["towels"] => {
    const id = nextTowelId(world, state, config)!
    return { ...towels, [id]: { kind: "carried", by: playerId, is, count } }
  }
  const isFree =
    hasRoomFor(state, "towels", by, config) &&
    nextTowelId(world, state, config) !== undefined
  if (tap.kind === "takeTowel") {
    if (!isFree || laundry.towels === 0) return state
    return {
      ...state,
      towels: taken("clean", 1),
      laundry: { ...laundry, towels: laundry.towels - 1 },
    }
  }
  if (tap.kind === "takeUsedTowels") {
    if (!isFree) return state
    const { own, room } = ownOf(world, tap.room)!
    if (litter[own.id].kind !== "used") return state
    const { [room]: lent = 0, ...others } = laundry.lent
    return {
      ...state,
      litter: { ...litter, [own.id]: { kind: "inWash" } },
      towels: taken("used", 1 + lent),
      laundry: { ...laundry, lent: others },
    }
  }
  const clean = towelsLike(state, playerId, "clean")
  if (clean.length === 0) return state
  if (tap.kind === "returnTowel") {
    return {
      ...state,
      towels: clean.reduce((left, [id]) => without(left, id), towels),
      laundry: { ...laundry, towels: laundry.towels + countOf(clean) },
    }
  }
  if (tap.kind === "hangTowels") {
    if (!isRailBare(world, state, tap.room)) return state
    const { own } = ownOf(world, tap.room)!
    return {
      ...state,
      litter: { ...litter, [own.id]: { kind: "putAway" } },
      towels: withoutOneOf(towels, playerId),
    }
  }
  const wanting = guests.find(
    ({ id, wants }) => id === tap.guest && wants?.what === "towel",
  )
  if (!wanting) return state
  const { room } = wanting
  const { lent } = laundry
  return {
    ...state,
    ...(room !== null && {
      laundry: { ...laundry, lent: { ...lent, [room]: (lent[room] ?? 0) + 1 } },
    }),
    towels: withoutOneOf(towels, playerId),
    guests: withChanged(guests, tap.guest, (guest) =>
      withWishGranted(world, guest, step, config),
    ),
  }
}
