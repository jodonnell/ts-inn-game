import type { Config } from "./config"
import { hasItem } from "./shop"
import type { GameState, Loose, Player, Whereabouts } from "./state"
import { isStuck } from "./walking"
import { findRoom, type Place, type World } from "./world"

/*
 * What can be in somebody's hands or lie about: the things that lay on a floor at first, and
 * bags, towels, cups, trays, linen, the luggage of guests, old keys, the numbers of rooms,
 * what a guest gives away and buckets, which come and go. The state keeps each kind by
 * itself, by their ids. What a tap does with them is in litter.ts, towels.ts, cups.ts,
 * cooking.ts, linen.ts, numbers.ts and bucketTaps.ts.
 *
 * Somebody has one thing in hand, or sheets and towels. Who has bought a basket has
 * several small ones in it: whatever lay on a floor at first, sheets and towels. Bags, cups,
 * trays, what a guest gives away, luggage, old keys, numbers and buckets don't go in there,
 * and take both hands.
 */

/** Where all that can be carried is. */
export type Carriables = Pick<
  GameState,
  | ("litter" | "bags" | "towels" | "cups" | "trays" | "keepsakes")
  | ("linen" | "luggage" | "oldKeys" | "numbers" | "buckets")
>

/** What a thing is one of, by the names of a state. */
export type LooseKind = keyof Carriables

/** Whoever can have something in hand: a player, or Sally, who owns nothing. */
export type Carrier = Pick<Player, "id" | "owns">

type ById<T> = Readonly<Record<string, T>>

/** Whether something is in the hands of a player, or of Sally. */
export const isHeldBy = (at: Whereabouts, playerId: string): boolean =>
  at.kind === "carried" && at.by === playerId

/** Those of some things that are in anybody's hands, worked out once, as no state ever changes. */
const inHands = new WeakMap<object, readonly (readonly [string, unknown])[]>()

const allInHands = <T extends Whereabouts>(
  all: ById<T>,
): readonly (readonly [string, T])[] => {
  const known = inHands.get(all)
  if (known) return known as readonly (readonly [string, T])[]
  const found = Object.entries(all).filter(([, { kind }]) => kind === "carried")
  inHands.set(all, found)
  return found
}

/** The first of these that a player has in hand, if any, with its id. */
export const heldOf = <T extends Whereabouts>(
  all: ById<T>,
  playerId: string,
): readonly [string, T] | undefined =>
  allInHands(all).find(([, at]) => isHeldBy(at, playerId))

/** All of these that somebody has in hand, each with its id. */
export const allHeldOf = <T extends Whereabouts>(
  all: ById<T>,
  playerId: string,
): (readonly [string, T])[] =>
  allInHands(all).filter(([, at]) => isHeldBy(at, playerId))

const KINDS: readonly LooseKind[] = [
  ...(["litter", "bags", "towels", "cups"] as const),
  ...(["trays", "keepsakes"] as const),
  ...(["oldKeys", "numbers"] as const),
  ...(["linen", "luggage", "buckets"] as const),
]
/** What everything is one of that somebody has in hand. */
export const kindsHeldBy = (things: Carriables, playerId: string) =>
  KINDS.flatMap((kind) =>
    allHeldOf<Whereabouts>(things[kind], playerId).map(() => kind),
  )

export const hasBasket = (by: Pick<Player, "owns">) => hasItem(by, "basket")
/** What takes both hands. With several numbers in there nobody could say which to hang up. */
const BY_HAND: readonly LooseKind[] = [
  ...(["bags", "cups", "trays", "luggage", "oldKeys"] as const),
  ...(["numbers", "keepsakes", "buckets"] as const),
]
/** Whether something is small enough for a basket. */
export const goesInBasket = (kind: LooseKind) => !BY_HAND.includes(kind)

/** Whether somebody can have things of all these kinds in hand at once. */
export const canHold = (
  kinds: readonly LooseKind[],
  by: Pick<Player, "owns">,
  { shop }: Config,
): boolean => {
  if (kinds.length <= 1) return true
  if (hasBasket(by))
    return kinds.length <= shop.basket.holds && kinds.every(goesInBasket)
  return (
    kinds.length === 2 && kinds.includes("linen") && kinds.includes("towels")
  )
}

/**
 * Whether what somebody has in hand, if anything, leaves a hand free for sheets or towels,
 * or all of it is in their basket: only then do they do anything with those.
 */
export const isOpenHanded = (things: Carriables, by: Carrier): boolean =>
  kindsHeldBy(things, by.id).every(
    (kind) =>
      kind === "linen" ||
      kind === "towels" ||
      (hasBasket(by) && goesInBasket(kind)),
  )

/** Whether nothing more fits in somebody's basket. */
export const isBasketFull = (
  things: Carriables,
  by: Carrier,
  config: Config,
): boolean =>
  hasBasket(by) &&
  isOpenHanded(things, by) &&
  !hasRoomFor(things, "litter", by, config)

/** Whether somebody can take one more thing of a kind, with what they have in hand. */
export const hasRoomFor = (
  things: Carriables,
  kind: LooseKind,
  by: Carrier,
  config: Config,
): boolean => canHold([...kindsHeldBy(things, by.id), kind], by, config)

export type Size = Readonly<{ width: number; height: number }>

/** Something of this size lying with its middle at these feet, or as near as whole units go. */
export const lyingAt = (
  { x, y }: Place,
  { width, height }: Size,
): Extract<Loose, { kind: "floor" }> => {
  const half = (size: number) => Math.floor(size / 2)
  return { kind: "floor", x: x - half(width), y: y - half(height) }
}

/** Which ways things that are put down together lie from the first: to the right first. */
const ASIDE = [
  ...([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const),
  ...([
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const),
]

/**
 * Where to put down so many things at once, so that one sees each of them: the first at
 * these feet, and the others around it, where somebody could stand if there is room for
 * that, and in any case in the same room.
 */
export const spotsAround = (
  world: World,
  place: Place,
  count: number,
  config: Config,
): Place[] => {
  const room = findRoom(world, place)
  const by = config.playerHalfSize
  const inRoom = ASIDE.map(([x, y]) => ({
    ...{ x: place.x + x * by, y: place.y + y * by },
  })).filter((spot) => findRoom(world, spot) === room)
  const isFree = (spot: Place, playerHalfSize: number) =>
    room !== undefined &&
    !isStuck(spot, world.rooms[room], { ...config, playerHalfSize })
  const others = [
    ...inRoom.filter((spot) => isFree(spot, by)),
    // Or at least in no wall and under no furniture
    ...inRoom.filter((spot) => !isFree(spot, by) && isFree(spot, 0)),
  ]
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? place : (others[i - 1] ?? place),
  )
}

/** All of these but the one with this id. */
export const without = <T>(all: ById<T>, id: string | undefined): ById<T> =>
  Object.fromEntries(Object.entries(all).filter(([each]) => each !== id))

/** The first of these ids that nothing has yet. */
export const firstFree = (
  ids: readonly string[],
  all: ById<unknown>,
): string | undefined => ids.find((id) => !Object.hasOwn(all, id))
