import type { Config } from "./config"
import type { GameState, Player } from "./state"
import { bringTo, withWishGranted } from "./wishes"
import type { Place, Rect, World } from "./world"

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
/** or at the bed in their room, by its id, while they sleep or are out. */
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
