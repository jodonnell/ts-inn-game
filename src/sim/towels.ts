import { bedOf, beforeUpset, isAsleep, isInBed } from "./beds"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import { isBothered } from "./phone"
import { isInReach } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Player, Wish } from "./state"
import { bodyOf, isSaidBy } from "./talking"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The towels that guests ask for on the phone. A player takes one from the shelves
 * of the supply closet, which never run out, and brings it to whoever asked. It is
 * in their hand and nowhere else: it goes to a guest or back to the shelves, and is
 * never put down.
 */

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

/** The shelves of a room that towels are on, each with what a tap there does. */
export const shelvesIn = (
  { rooms }: World,
  room: string,
  { towel }: Player,
): (Rect & Readonly<{ tap: ShelfTap }>)[] =>
  rooms[room].furniture
    .filter(({ kind }) => kind === "linens")
    .map((shelves) => ({
      ...shelves,
      tap: { kind: towel ? "returnTowel" : "takeTowel" },
    }))

/** Whether a guest is in the room they have, and could be handed something. */
const isUpIn = (world: World, guest: Guest, room: string) =>
  roomAt(world, guest.place) === room && !isAsleep(guest)

/**
 * What a tap with a towel in hand would do for the guest of the room one is in who
 * wants it: hand it to them, or lay it on their bed. That is there also while they
 * sleep or are out, so it can always be brought.
 */
export const bringTapOf = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  place: Place,
  config: Config,
): GiveTap | LeaveTap | null => {
  const here = roomAt(world, place)
  const wanting = guests.filter(({ room, wants }) => room === here && wants)
  const bed = bedOf(world, here)
  const isByBed = bed !== undefined && isInReach(place, bed, config)
  const near = wanting.find(
    (guest) =>
      isUpIn(world, guest, here) &&
      ((isByBed && isInBed(guest)) ||
        isInReach(place, bodyOf(guest, config), config)),
  )
  if (near) return { kind: "giveTowel", guest: near.id }
  return wanting.length > 0 && isByBed
    ? { kind: "leaveTowel", guest: wanting[0].id, bed: bed.id }
    : null
}

const withoutTowel = ({ towel: _, ...player }: Player): Player => {
  void _
  return player
}

/** Whether what a guest wants has taken too long by this step. */
export const isLate = ({ since }: Wish, step: number, config: Config) =>
  step >= since + stepsIn(config.towel.lateAfter, config)

/**
 * A guest who gets their towel in the step after this one. They thank whoever
 * brought it if they are there and at ease, but coolly if it is late. Who was
 * angry at somebody who walked in is at ease again with it.
 */
const withWishGranted = (
  world: World,
  { wants, ...guest }: Guest,
  step: number,
  config: Config,
): Guest => {
  const { room } = guest
  const doing = beforeUpset(guest.doing)
  const isThere = room !== null && isUpIn(world, guest, room)
  if (!wants || !isThere || isBothered(doing)) return guest
  const line = isLate(wants, step, config) ? "getsTowelLate" : "getsTowel"
  return {
    ...guest,
    ...(doing && { doing }),
    says: { line, since: step + 1 },
  }
}

/**
 * The state after a player's tap with a towel or for one, in the step after
 * `step`. It changes nothing if someone settled before them has brought one.
 */
export const tapTowel = <T extends Pick<GameState, "players" | "guests">>(
  world: World,
  state: T,
  tap: TowelTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { players, guests } = state
  const withPlayer = (change: (player: Player) => Player) =>
    players.map((each) => (each.id === playerId ? change(each) : each))
  if (tap.kind === "takeTowel")
    return {
      ...state,
      players: withPlayer((player) => ({ ...player, towel: true })),
    }
  if (tap.kind === "returnTowel")
    return { ...state, players: withPlayer(withoutTowel) }
  if (!guests.some(({ id, wants }) => id === tap.guest && wants)) return state
  return {
    ...state,
    players: withPlayer(withoutTowel),
    guests: guests.map((guest) =>
      guest.id === tap.guest
        ? withWishGranted(world, guest, step, config)
        : guest,
    ),
  }
}

/**
 * The guests by this step: those whose towel is late by now, and those whose
 * thanks for one are said.
 */
export const stepTowels = (
  { step, guests }: Pick<GameState, "step" | "guests">,
  config: Config,
): GameState["guests"] =>
  shared(
    guests,
    guests.map((guest): Guest => {
      const { says, ...silent } = guest
      const { wants, lateTowel } = guest
      if (wants && !lateTowel && isLate(wants, step, config))
        return { ...guest, lateTowel: true }
      const isThanks =
        says?.line === "getsTowel" || says?.line === "getsTowelLate"
      return isThanks && isSaidBy(says, step, config) ? silent : guest
    }),
  )
