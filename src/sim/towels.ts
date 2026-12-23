import { bedOf, isInBed } from "./beds"
import type { Config } from "./config"
import { isInReach } from "./reach"
import type { GameState, Player } from "./state"
import { bodyOf } from "./talking"
import { isUpIn, withWishGranted } from "./wishes"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The towels that guests ask for on the phone. A player takes one from the shelves
 * of the supply closet, and brings it to whoever asked. The state keeps those that
 * are out of the closet, each in hand or lying where somebody put it down: see
 * litter.ts. There can be `mostOut` at once. One that goes to a guest or back to
 * the shelves is gone.
 */

/** The id of each towel that can be out of the closet. */
export const towelIdsOf = ({ towel }: Config): readonly string[] =>
  Array.from({ length: towel.mostOut }, (_, i) => `towel-${i + 1}`)

type Towels = GameState["towels"]

/** The id of the towel that a player has in hand, if any. */
const towelOf = (towels: Towels, playerId: string): string | undefined =>
  Object.entries(towels).find(
    ([, at]) => at.kind === "carried" && at.by === playerId,
  )?.[0]

export const hasTowel = (
  { towels }: Pick<GameState, "towels">,
  playerId: string,
): boolean => towelOf(towels, playerId) !== undefined

/** The first towel there is in the closet, if there is any. */
const nextTowel = (towels: Towels, config: Config): string | undefined =>
  towelIdsOf(config).find((id) => !Object.hasOwn(towels, id))

/** What a tap at the shelves does. */
export type ShelfTap =
  Readonly<{ kind: "takeTowel" }> | Readonly<{ kind: "returnTowel" }>
/** What a tap with a towel in hand does by the guest who wants it, */
export type GiveTap = Readonly<{ kind: "giveTowel"; guest: string }>
/** or at the bed in their room, by its id. */
export type LeaveTap = Readonly<{
  kind: "leaveTowel"
  guest: string
  bed: string
}>
export type TowelTap = ShelfTap | GiveTap | LeaveTap

/**
 * The shelves of a room that towels are on, each with what a tap there does for a
 * player. There are none while no more can be taken.
 */
export const shelvesIn = (
  { rooms }: World,
  { towels }: Pick<GameState, "towels">,
  room: string,
  { id }: Player,
  config: Config,
): (Rect & Readonly<{ tap: ShelfTap }>)[] => {
  const isHeld = towelOf(towels, id) !== undefined
  if (!isHeld && nextTowel(towels, config) === undefined) return []
  return rooms[room].furniture
    .filter(({ kind }) => kind === "linens")
    .map((shelves) => ({
      ...shelves,
      tap: { kind: isHeld ? "returnTowel" : "takeTowel" },
    }))
}

/**
 * Who a towel can be brought to in a room: everyone there who wants one, also
 * while they sleep or are out, those who could be handed it, and the bed it can be
 * laid on, if anyone wants it.
 */
export const wantingIn = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  room: string,
) => {
  const wanting = guests.filter(
    (guest) => guest.room === room && guest.wants?.what === "towel",
  )
  return {
    wanting,
    up: wanting.filter((guest) => isUpIn(world, guest, room)),
    bed: wanting.length > 0 ? bedOf(world, room) : undefined,
  }
}

/**
 * What a tap with a towel in hand would do for the guest of the room one is in who
 * wants it: hand it to them, or lay it on their bed. That is there also while they
 * sleep or are out, so it can always be brought.
 */
export const bringTapOf = (
  world: World,
  state: Pick<GameState, "guests">,
  place: Place,
  config: Config,
): GiveTap | LeaveTap | null => {
  const { wanting, up, bed } = wantingIn(world, state, roomAt(world, place))
  const isByBed = bed !== undefined && isInReach(place, bed, config)
  const near = up.find(
    (guest) =>
      (isByBed && isInBed(guest)) ||
      isInReach(place, bodyOf(guest, config), config),
  )
  if (near) return { kind: "giveTowel", guest: near.id }
  return isByBed
    ? { kind: "leaveTowel", guest: wanting[0].id, bed: bed.id }
    : null
}

/** The towels without the one a player has in hand. */
const withoutTowelOf = (towels: Towels, playerId: string): Towels => {
  const held = towelOf(towels, playerId)
  return Object.fromEntries(
    Object.entries(towels).filter(([id]) => id !== held),
  )
}

/**
 * The state after a player's tap with a towel or for one, in the step after
 * `step`. It changes nothing if someone settled before them has brought one, or
 * taken the last.
 */
export const tapTowel = <T extends Pick<GameState, "towels" | "guests">>(
  world: World,
  state: T,
  tap: TowelTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { towels, guests } = state
  if (tap.kind === "takeTowel") {
    const next = nextTowel(towels, config)
    if (next === undefined) return state
    const taken = { [next]: { kind: "carried", by: playerId } } as const
    return { ...state, towels: { ...towels, ...taken } }
  }
  if (tap.kind === "returnTowel")
    return { ...state, towels: withoutTowelOf(towels, playerId) }
  const isWanted = guests.some(
    ({ id, wants }) => id === tap.guest && wants?.what === "towel",
  )
  if (!isWanted) return state
  return {
    ...state,
    towels: withoutTowelOf(towels, playerId),
    guests: guests.map((guest) =>
      guest.id === tap.guest
        ? withWishGranted(world, guest, step, config)
        : guest,
    ),
  }
}
