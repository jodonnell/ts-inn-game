import { BOX, deskForBox, type SetOnDeskTap } from "./boxOnDesk"
import { bucketsIn } from "./buckets"
import { CONFIG, type Config } from "./config"
import { isAnyOn, isVessel, type Vessel } from "./cooking"
import { isUsedCup } from "./cups"
import { goodKindOf, isGood, type GoodKind } from "./goods"
import {
  allHeldOf,
  hasBasket,
  goesInBasket,
  hasRoomFor,
  isHeldBy,
  lyingAt,
  spotsAround,
  without,
  type Carriables,
  type Carrier,
  type Size,
} from "./loose"
import { keepsakeOf, type Kept } from "./keepsakes"
import { luggageKindOf, luggageSizeOf, type LuggageKind } from "./luggage"
import { doorsToHangOn, type HangNumberTap } from "./numbers"
import type { OldKeyId } from "./oldKeys"
import { isInReach, isWithin } from "./reach"
import type { Bag, GameState, Linen, Loose, Player, Whereabouts } from "./state"
import {
  middleOf,
  roomAt,
  type Litter,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * Things that lay on a floor at first. They are picked up into someone's
 * hands, one at a time and a key besides, but sheets and towels together, and put down at their feet or where
 * they belong: the pillow back on its bed, the towels back on their rail, what a
 * guest forgot in their wardrobe or on their desk, and rubbish in a bin. A bin's bag is taken out of it, and goes in the big bin in the
 * street, or in the big can in the supply closet, to come out with the others as one
 * big bag. A towel out of the supply closet (see towels.ts), a cup of coffee (see
 * cups.ts) or the linen of a bed (see linen.ts) are carried and put down like them.
 */

/**
 * What is carried: everything that lay on a floor at first, `towels` of a room
 * among it, bags, a `bigBag` of them, the clean `towel` that is from the closet or others that aren't, a `cup` of
 * coffee, an `emptyCup`, a `breakfastTray` with anything on it, an `emptyTray` or a
 * `usedTray`, the linen of a bed, what a guest has given away, the luggage of
 * guests, the old keys, and the `number` of a room.
 */
export type Carried =
  | Litter["kind"]
  | "bag"
  | "bigBag"
  | GoodKind
  | "towel"
  | "usedTowels"
  | "wetTowels"
  | "cup"
  | "emptyCup"
  | "breakfastTray"
  | "emptyTray"
  | "usedTray"
  | "pan"
  | "panOfEggs"
  | "skillet"
  | "burntSkillet"
  /** or the pot, */
  | "pot"
  | "burntPot"
  | "usedLinen"
  | "wetLinen"
  | "cleanLinen"
  | Kept
  | LuggageKind
  | OldKeyId
  | "number"
  | "bucket"

/** Something lying on a floor now, whatever it is. */
export type Lying = Rect & Readonly<{ id: string; kind: Carried }>

/** What goes in a bin. */
const RUBBISH = [
  ...(["bottle", "tray", "newspaper"] as const),
  ...(["tin", "crisps", "takeaway"] as const),
]
export type Rubbish = (typeof RUBBISH)[number]

export const isRubbish = (kind: Lying["kind"]): kind is Rubbish =>
  RUBBISH.some((each) => each === kind)

/** What a guest forgot, and which piece of furniture of their room it goes in or on. */
const TIDIED_INTO = {
  shoe: "wardrobe",
  sock: "wardrobe",
  book: "writing-desk",
  cards: "writing-desk",
} as const
export type Forgotten = keyof typeof TIDIED_INTO
export type TidiedInto = (typeof TIDIED_INTO)[Forgotten]

/** What a tap at something on the floor does. */
export type PickUpTap = Readonly<{ kind: "pickUp"; id: string }>
/** What a tap with something in hand does, with nothing else to act on. */
export type PutDownTap = Readonly<{
  kind: "putDown"
  id: string
  /** All of it, if they have both sheets and towels in hand, or more in a basket. */
  thing: Carried | "linenAndTowels" | "basketful"
}>
/** What a tap with the pillow in hand does at a bed of its room, by its id. */
export type PutBackTap = Readonly<{
  kind: "putBack"
  id: string
  thing: "pillow"
  bed: string
}>
/**
 * What a tap with the towels in hand does at the rail of their room's
 * bathroom, the room it is in.
 */
export type HangBackTap = Readonly<{
  kind: "hangBack"
  id: string
  room: string
}>
/** What a tap does with something that a guest forgot, where it goes in its room. */
export type TidyAwayTap = Readonly<{
  kind: "tidyAway"
  id: string
  thing: Forgotten
  into: TidiedInto
  room: string
}>
/** What a tap with rubbish in hand does at the bin of the room it is in. */
export type ThrowAwayTap = Readonly<{
  kind: "throwAway"
  id: string
  thing: Rubbish
  room: string
}>
/** What it does there once the bin is full: nothing. */
export type BinFullTap = Readonly<{ kind: "binFull"; room: string }>
/** What a tap with empty hands does at a bin with anything in it. */
export type TakeOutTap = Readonly<{ kind: "takeOut"; room: string }>
/** What a tap with a bag in hand does at the big can of the room it is in. */
export type PutInCanTap = Readonly<{
  kind: "putInCan"
  id: string
  room: string
}>
/** What it does there once the can is full: nothing. */
export type CanFullTap = Readonly<{ kind: "canFull"; room: string }>
/** What a tap with empty hands does at a big can with any bag in it. */
export type EmptyCanTap = Readonly<{ kind: "emptyCan"; room: string }>
/** What a tap with a bag in hand, big or not, does at the big bin in the street. */
export type DumpTap = Readonly<{ kind: "dump"; id: string }>
/** What it does there once the bin is full: nothing. */
export type BigBinFullTap = Readonly<{ kind: "bigBinFull"; room: string }>
export type LitterTap =
  | PickUpTap
  | PutDownTap
  | PutBackTap
  | HangBackTap
  | TidyAwayTap
  | ThrowAwayTap
  | BinFullTap
  | TakeOutTap
  | PutInCanTap
  | CanFullTap
  | EmptyCanTap
  | DumpTap
  | HangNumberTap
  | BigBinFullTap
  | SetOnDeskTap

const LINEN_KINDS = {
  ...{ used: "usedLinen", wet: "wetLinen", clean: "cleanLinen" },
} as const satisfies Record<Linen["is"], Carried>
const TOWEL_KINDS = {
  ...{ used: "usedTowels", wet: "wetTowels", clean: "towel" },
} as const satisfies Record<Linen["is"], Carried>

/**
 * The id of the big bag with all that was in the big can of a room, from the step it
 * was taken out in. It is kept among the bags, and only its id tells it from them.
 */
export const bigBagIdOf = (room: string, step: number) =>
  `big-bag-${room}-${step}`
const isBigBag = (id: string) => id.startsWith("big-bag-")

/** What a bag is, or a good thing that is kept among them, by its id. */
export const bagKindOf = (id: string) =>
  goodKindOf(id) ?? (isBigBag(id) ? "bigBag" : "bag")

/** How wide and deep a bag is, by its id. */
export const bagSizeOf = (
  id: string,
  { bagSize, bigBagSize, goodSize }: Config,
) => (isGood(id) ? goodSize : isBigBag(id) ? bigBagSize : bagSize)

/** What a pan is called, with what has burnt in it or without. */
const VESSEL_KINDS: Readonly<
  Record<Vessel, Readonly<Record<"empty" | "burnt", Carried>>>
> = {
  pan: { empty: "pan", burnt: "panOfEggs" },
  skillet: { empty: "skillet", burnt: "burntSkillet" },
  pot: { empty: "pot", burnt: "burntPot" },
}

/** What there is of each kind that comes and goes, by an id of it, and how big it is. */
const LOOSE = {
  bags: { kindOf: (_, id) => bagKindOf(id), sizeOf: bagSizeOf },
  towels: {
    kindOf: ({ towels }, id) => TOWEL_KINDS[towels[id].is],
    sizeOf: (_, { towel }) => towel.size,
  },
  cups: {
    kindOf: (_, id) => (isUsedCup(id) ? "emptyCup" : "cup"),
    sizeOf: (_, { coffee }) => coffee.cupSize,
  },
  trays: {
    kindOf: ({ trays }, id) => {
      const isFull = isAnyOn(trays[id])
      if (isVessel(id)) return VESSEL_KINDS[id][isFull ? "burnt" : "empty"]
      if (trays[id].used) return "usedTray"
      return isFull ? "breakfastTray" : "emptyTray"
    },
    sizeOf: (_, { breakfast }) => breakfast.traySize,
  },
  keepsakes: {
    // Only what is one gets there.
    kindOf: (_, id) => keepsakeOf(id)!,
    sizeOf: (_, { keepsakes }) => keepsakes.size,
  },
  linen: {
    kindOf: ({ linen }, id) => LINEN_KINDS[linen[id].is],
    sizeOf: (_, { linen }) => linen.size,
  },
  luggage: { kindOf: (_, id) => luggageKindOf(id), sizeOf: luggageSizeOf },
  oldKeys: {
    kindOf: (_, id) => id as OldKeyId,
    sizeOf: (_, { lockedIn }) => lockedIn.keySize,
  },
  numbers: {
    kindOf: () => "number",
    sizeOf: (_, { numbers }) => numbers.size,
  },
  buckets: {
    kindOf: () => "bucket",
    sizeOf: (_, { leaks }) => leaks.bucketSize,
  },
} as const satisfies Record<
  string,
  Readonly<{
    kindOf: (things: Come, id: string) => Carried
    sizeOf: (id: string, config: Config) => Size
  }>
>
type LooseKind = keyof typeof LOOSE
type Come = Pick<
  GameState,
  | "bags"
  | "towels"
  | "cups"
  | "trays"
  | "keepsakes"
  | "linen"
  | "luggage"
  | "oldKeys"
  | "numbers"
>
type Loosely = Come & Pick<GameState, "buckets">
const LOOSE_KINDS = Object.keys(LOOSE) as readonly LooseKind[]
/**
 * All that has to be tidied up. Nobody minds luggage, old keys or buckets as they do the rest.
 */
const NOT_TIDIED: readonly LooseKind[] = ["luggage", "oldKeys", "buckets"]
const TIDIED_KINDS = LOOSE_KINDS.filter((kind) => !NOT_TIDIED.includes(kind))

/** Among which of these something is, or none if it lay on a floor at first. */
const looseKindOf = (things: Loosely, id: string): LooseKind | undefined =>
  LOOSE_KINDS.find((kind) => Object.hasOwn(things[kind], id))

/** Something that lay on a floor at first, and the room it belongs to. */
type Belonging = Readonly<{ thing: Litter; room: string }>

/** Worked out once for each world, as it never changes. */
const known = new WeakMap<World, ReadonlyMap<string, Belonging>>()

/** Every thing of the inn by its id, in order, with the room it belongs to. */
const thingsIn = (world: World): ReadonlyMap<string, Belonging> => {
  const found =
    known.get(world) ??
    new Map(
      Object.entries(world.rooms).flatMap(([room, { litter }]) =>
        litter.map((thing) => [thing.id, { thing, room }] as const),
      ),
    )
  known.set(world, found)
  return found
}

/** Something that lay on a floor at first, by its id. It throws for no such thing. */
export const thingOf = (world: World, id: string): Belonging => {
  const found = thingsIn(world).get(id)
  if (!found) throw new Error(`There is no "${id}" in this inn`)
  return found
}

type ByRoom = ReadonlyMap<string, readonly Lying[]>
/** By the things, as a state has them */
const lain = new WeakMap<
  object,
  Readonly<{ world: World; config: Config; byRoom: ByRoom }>
>()

/**
 * Those of some things that lie on the floor of a room, given how to find all that lie on any.
 * That is only done once, as no state ever changes: rules ask it many times in each step, and
 * a big inn has many things.
 */
const lyingIn = (
  world: World,
  things: object,
  room: string,
  config: Config,
  find: () => readonly Lying[],
): readonly Lying[] => {
  const known = lain.get(things)
  if (known?.world === world && known.config === config)
    return known.byRoom.get(room) ?? []
  const byRoom = new Map<string, Lying[]>()
  for (const lying of find()) {
    const its = roomAt(world, middleOf(lying))
    const before = byRoom.get(its)
    if (before) before.push(lying)
    else byRoom.set(its, [lying])
  }
  lain.set(things, { world, config, byRoom })
  return byRoom.get(room) ?? []
}

/** All of a kind that comes and goes that lies on the floor of a room. */
const looseIn = (
  world: World,
  things: Loosely,
  kind: LooseKind,
  room: string,
  config: Config,
): readonly Lying[] =>
  lyingIn(world, things[kind], room, config, () =>
    Object.entries<Whereabouts>(things[kind]).flatMap(([id, at]): Lying[] => {
      if (at.kind !== "floor") return []
      const { width, height } = LOOSE[kind].sizeOf(id, config)
      const { x, y } = at
      return [{ id, kind: LOOSE[kind].kindOf(things, id), x, y, width, height }]
    }),
  )

const allLitterIn = (
  world: World,
  state: Pick<GameState, "litter"> & Loosely,
  room: string,
  config: Config,
): readonly Lying[] => [
  ...lyingIn(world, state.litter, room, config, () =>
    [...thingsIn(world).values()].flatMap(({ thing }): Lying[] => {
      const at = state.litter[thing.id]
      return at.kind === "floor" ? [{ ...thing, x: at.x, y: at.y }] : []
    }),
  ),
  ...TIDIED_KINDS.flatMap((kind) => looseIn(world, state, kind, room, config)),
]

/** What lay in the rooms that were asked for, by the things that lay there at first. */
const tidied = new WeakMap<
  GameState["litter"],
  Readonly<{
    world: World
    config: Config
    /** All the others then: it holds only for the same. */
    all: Loosely
    byRoom: Map<string, readonly Lying[]>
  }>
>()

/**
 * What lies on the floor of a room now, wherever it lay at first: the things
 * of the inn in order, and then bags, towels, cups, trays and linen in the order they were
 * taken out. Luggage is apart from it, and so are old keys: see `luggageIn` and `oldKeysIn`.
 */
export const litterIn = (
  world: World,
  state: Omit<Carriables, "luggage" | "oldKeys" | "buckets">,
  room: string,
  config: Config = CONFIG,
): Lying[] => {
  // None of the kinds that are tidied up asks for the others.
  const all = state as typeof state & Loosely
  let known = tidied.get(state.litter)
  if (
    known?.world !== world ||
    known.config !== config ||
    TIDIED_KINDS.some((kind) => known?.all[kind] !== all[kind])
  ) {
    known = { world, config, all, byRoom: new Map() }
    tidied.set(state.litter, known)
  }
  const { byRoom } = known
  const lying = byRoom.get(room) ?? allLitterIn(world, all, room, config)
  byRoom.set(room, lying)
  return [...lying]
}

const NONE: Loosely = {
  ...{ bags: {}, towels: {}, cups: {}, trays: {}, keepsakes: {}, linen: {} },
  ...{ luggage: {}, oldKeys: {}, numbers: {}, buckets: {} },
}

/** The luggage that stands on the floor of a room now. */
export const luggageIn = (
  world: World,
  { luggage }: Pick<GameState, "luggage">,
  room: string,
  config: Config = CONFIG,
): Lying[] => [...looseIn(world, { ...NONE, luggage }, "luggage", room, config)]

/** The old keys that lie there, which nobody minds: see oldKeys.ts. */
export const oldKeysIn = (
  world: World,
  { oldKeys }: Pick<GameState, "oldKeys">,
  room: string,
  config: Config = CONFIG,
): Lying[] => [...looseIn(world, { ...NONE, oldKeys }, "oldKeys", room, config)]

/** All that can be picked up in a room: what lies there, and the buckets. */
export const toPickUpIn = (
  world: World,
  state: Carriables,
  room: string,
  config: Config = CONFIG,
): Lying[] => [
  ...litterIn(world, state, room, config),
  ...bucketsIn(world, state, room, config).map((each) => ({
    ...each,
    kind: "bucket" as const,
  })),
]

/**
 * The things of a room, wherever they are now, that aren't put away: its towels too
 * while they are used, or in the wash.
 */
export const outOfPlaceIn = (
  world: World,
  { litter }: Pick<GameState, "litter">,
  room: string,
): Litter[] =>
  world.rooms[room].litter.filter(({ id }) => litter[id].kind !== "putAway")

/** Where something that can be carried is now. */
const whereIs = (things: Carriables, id: string): Whereabouts =>
  things[looseKindOf(things, id) ?? "litter"][id]

/** The ids of all that a player carries: see `canHold` for how much that can be. */
export const allCarriedBy = (things: Carriables, playerId: string): string[] =>
  [
    ...[things.litter, things.bags, things.linen, things.towels],
    ...[
      things.cups,
      things.trays,
      ...[things.keepsakes, things.luggage],
      ...[things.oldKeys, things.numbers],
      things.buckets,
    ],
  ]
    .flatMap((all) => allHeldOf<Whereabouts>(all, playerId))
    .map(([id]) => id)

/** The first of them, if any. */
export const carriedBy = (
  things: Carriables,
  playerId: string,
): string | undefined => allCarriedBy(things, playerId)[0]

const isLaundry = (kind: LooseKind | undefined) =>
  kind === "linen" || kind === "towels"

/** Whether all that a player has in hand, if anything, is sheets or towels. */
export const hasOnlyLaundry = (things: Carriables, playerId: string): boolean =>
  allCarriedBy(things, playerId).every((id) =>
    isLaundry(looseKindOf(things, id)),
  )

/** Whether somebody has a hand free, or room in their basket, for something lying about. */
export const canPickUp = (
  things: Carriables,
  id: string,
  by: Carrier,
  config: Config,
): boolean =>
  hasRoomFor(things, looseKindOf(things, id) ?? "litter", by, config)

/** Whether something lying about, by its id, would go in a basket. */
export const isSmall = (things: Carriables, id: string): boolean =>
  goesInBasket(looseKindOf(things, id) ?? "litter")

/** What something that can be carried is. */
export const kindOf = (world: World, things: Loosely, id: string): Carried => {
  const kind = looseKindOf(things, id)
  return kind ? LOOSE[kind].kindOf(things, id) : thingOf(world, id).thing.kind
}

/** Whether these are the sheets of one bed and the towels of one rail, and no more. */
const areLinenAndTowels = (things: Loosely, ids: readonly string[]) =>
  ids.length === 2 &&
  (["linen", "towels"] as const).every((kind) =>
    ids.some((id) => looseKindOf(things, id) === kind),
  )

/**
 * What a tap with these in hand does with nothing else to act on: put all of it down.
 * Only what is carried is ever in hand: see check.ts.
 */
export const putDownTapOf = (
  world: World,
  things: Loosely,
  [id, ...others]: readonly string[],
): PutDownTap => ({
  ...{ kind: "putDown", id },
  thing:
    others.length === 0
      ? kindOf(world, things, id)
      : areLinenAndTowels(things, [id, ...others])
        ? "linenAndTowels"
        : "basketful",
})

/** What a tap with something in hand does at a place that is for it. */
export type PlaceTap =
  | PutBackTap
  | HangBackTap
  | TidyAwayTap
  | ThrowAwayTap
  | BinFullTap
  | PutInCanTap
  | CanFullTap
  | DumpTap
  | HangNumberTap
  | BigBinFullTap
  | SetOnDeskTap

/** How many things a bin of the inn holds, as it is now. */
export const binHoldsOf = (
  { innOwns }: Pick<GameState, "innOwns">,
  { binHolds, innShop }: Config,
): number =>
  innOwns.includes("biggerBins") ? innShop.biggerBins.holds : binHolds

/**
 * The places of a room that are for what somebody has in hand, each with what a
 * tap beside it does: a bed of its own room for the pillow, the rail of their
 * room's bathroom for the towels, a piece of its furniture for what a guest
 * forgot, any bin for rubbish, though a full one takes nothing, and the big bin for a bag, until it is full too. A big can is for a bag too,
 * but for no big one. The number of a room is for any door without its own. For sheets and towels see laundry.ts.
 */
export const placesFor = (
  world: World,
  state: Pick<
    GameState,
    | ("bins" | "cans" | "dumpsters" | "bags" | "innOwns")
    | ("numbers" | "wrongNumbers")
  >,
  id: string,
  room: string,
  config: Config,
): (Rect & Readonly<{ tap: PlaceTap }>)[] => {
  const { bins, cans, dumpsters, bags } = state
  const { bin, dumpster, can, rail, fixtures, furniture } = world.rooms[room]
  // Put down anywhere, and never thrown away
  if (isGood(id)) return []
  if (id === BOX) return deskForBox(world, room)
  if (Object.hasOwn(bags, id)) {
    const tap: PlaceTap =
      cans[room] < config.canHolds
        ? { kind: "putInCan", id, room }
        : { kind: "canFull", room }
    const dump: PlaceTap =
      dumpsters[room] < config.garbage.binHolds
        ? { kind: "dump", id }
        : { kind: "bigBinFull", room }
    return [
      ...(dumpster ? [{ ...dumpster, tap: dump }] : []),
      ...(can && !isBigBag(id) ? [{ ...can, tap }] : []),
    ]
  }
  if (Object.hasOwn(state.numbers, id))
    return doorsToHangOn(world, state, id, room)
  const found = thingsIn(world).get(id)
  if (!found) return []
  const { kind } = found.thing
  if (isRubbish(kind)) {
    if (!bin) return []
    const tap: PlaceTap =
      bins[room] < binHoldsOf(state, config)
        ? { kind: "throwAway", id, thing: kind, room }
        : { kind: "binFull", room }
    return [{ ...bin, tap }]
  }
  if (kind === "towels") {
    const isOwn = room === world.guestRooms[found.room]?.bathroom
    return isOwn && rail
      ? [{ ...rail, tap: { kind: "hangBack", id, room } }]
      : []
  }
  if (room !== found.room) return []
  if (kind !== "pillow") {
    const into = TIDIED_INTO[kind]
    return furniture
      .filter((piece) => piece.kind === into)
      .map((piece) => ({
        ...piece,
        tap: { kind: "tidyAway", id, thing: kind, into, room },
      }))
  }
  return fixtures
    .filter(({ type }) => type === "bed")
    .map((bed) => ({
      ...bed,
      tap: { kind: "putBack", id, thing: kind, bed: bed.id },
    }))
}

/** All that somebody has in hand of what was on a floor at first, and is so, by their ids. */
const heldLike = (
  world: World,
  litter: GameState["litter"],
  playerId: string,
  isSo: (belonging: Belonging) => boolean,
): string[] =>
  allHeldOf(litter, playerId).flatMap(([id]) =>
    isSo(thingOf(world, id)) ? [id] : [],
  )

const PUT_AWAY = { kind: "putAway" } as const
const withPutAway = (litter: GameState["litter"], ids: readonly string[]) => ({
  ...litter,
  ...Object.fromEntries(ids.map((id) => [id, PUT_AWAY])),
})

/** The rubbish that somebody has in hand, by its ids. */
export const rubbishOf = (
  world: World,
  { litter }: Pick<GameState, "litter">,
  playerId: string,
): string[] =>
  heldLike(world, litter, playerId, ({ thing }) => isRubbish(thing.kind))

/** What of a room somebody has in hand that goes in or on the same piece of furniture. */
export const forgottenOf = (
  world: World,
  { litter }: Pick<GameState, "litter">,
  playerId: string,
  { into, room }: Pick<TidyAwayTap, "into" | "room">,
): string[] =>
  heldLike(
    world,
    litter,
    playerId,
    ({ thing: { kind }, room: own }) =>
      own === room &&
      kind in TIDIED_INTO &&
      TIDIED_INTO[kind as Forgotten] === into,
  )

/**
 * What is in hand and in bins after a player drops all their rubbish in one, or as much as
 * there is room for. It changes nothing if someone whose tap was settled before it has
 * filled it.
 */
export const throwAway = (
  world: World,
  { litter, bins, innOwns }: Pick<GameState, "litter" | "bins" | "innOwns">,
  { room }: ThrowAwayTap,
  playerId: string,
  config: Config,
): Pick<GameState, "litter" | "bins"> => {
  const thrown = rubbishOf(world, { litter }, playerId).slice(
    0,
    binHoldsOf({ innOwns }, config) - bins[room],
  )
  return {
    litter: withPutAway(litter, thrown),
    bins: { ...bins, [room]: bins[room] + thrown.length },
  }
}

/**
 * What a tap with empty hands would do at the bin of the room one is in, if it
 * is in reach: take out its bag, if anything is in it.
 */
export const takeOutTapOf = (
  world: World,
  { bins }: Pick<GameState, "bins">,
  place: Place,
  config: Config,
): TakeOutTap | null => {
  const room = roomAt(world, place)
  const { bin } = world.rooms[room]
  if (!bin || bins[room] === 0 || !isInReach(place, bin, config)) return null
  return { kind: "takeOut", room }
}

/**
 * The id of the bag taken out of a room's bin in a step. Only one can be, as
 * that empties it.
 */
export const bagIdOf = (room: string, step: number) => `bag-${room}-${step}`

/**
 * The bins and bags after a player takes out a bag in this step. It changes
 * nothing if someone whose tap was settled before it has emptied the bin, also if
 * something was thrown in since: two bags of one step would have the same id.
 */
export const takeOut = (
  { bins, bags }: Pick<GameState, "bins" | "bags">,
  { room }: TakeOutTap,
  playerId: string,
  step: number,
): Pick<GameState, "bins" | "bags"> => {
  const id = bagIdOf(room, step)
  if (bins[room] === 0 || Object.hasOwn(bags, id)) return { bins, bags }
  return {
    bins: { ...bins, [room]: 0 },
    bags: { ...bags, [id]: { kind: "carried", by: playerId } },
  }
}

/**
 * What a tap with empty hands would do at the big can of a room, if there is one with
 * any bag in it.
 */
export const canToEmptyIn = (
  world: World,
  { cans }: Pick<GameState, "cans">,
  room: string,
): (Rect & Readonly<{ tap: EmptyCanTap }>)[] => {
  const { can } = world.rooms[room]
  return can && cans[room] > 0
    ? [{ ...can, tap: { kind: "emptyCan", room } }]
    : []
}

/**
 * The big cans and the bags after a player puts one in. It changes nothing if someone
 * whose tap was settled before it has filled the can: the bag stays in their hands.
 */
export const putInCan = (
  { cans, bags }: Pick<GameState, "cans" | "bags">,
  { id, room }: PutInCanTap,
  playerId: string,
  { canHolds }: Config,
): Pick<GameState, "cans" | "bags"> => {
  if (cans[room] >= canHolds) return { cans, bags }
  const others = withoutBag(bags, id, playerId)
  if (others === bags) return { cans, bags }
  return { cans: { ...cans, [room]: cans[room] + 1 }, bags: others }
}

/**
 * The same after a player takes all of them out in this step, as one. It changes
 * nothing if someone settled before them has, also if a bag has gone in since: two
 * big bags of one step would have the same id.
 */
export const emptyCan = (
  { cans, bags }: Pick<GameState, "cans" | "bags">,
  { room }: EmptyCanTap,
  playerId: string,
  step: number,
): Pick<GameState, "cans" | "bags"> => {
  const id = bigBagIdOf(room, step)
  if (cans[room] === 0 || Object.hasOwn(bags, id)) return { cans, bags }
  const count = cans[room]
  const bag = { kind: "carried", by: playerId, ...(count > 1 && { count }) }
  return {
    cans: { ...cans, [room]: 0 },
    bags: { ...bags, [id]: bag as Bag },
  }
}

/** The bags without this one, if this player still carries it. */
const withoutBag = (
  bags: GameState["bags"],
  id: string,
  playerId: string,
): GameState["bags"] =>
  Object.hasOwn(bags, id) && isHeldBy(bags[id], playerId)
    ? without(bags, id)
    : bags

/** How wide and deep something that can be carried is. */
const sizeOf = (
  world: World,
  things: Carriables,
  id: string,
  config: Config,
): Size => {
  const kind = looseKindOf(things, id)
  return kind ? LOOSE[kind].sizeOf(id, config) : thingOf(world, id).thing
}

/** The fields of what can be carried that say where it is. */
const WHERE: ReadonlySet<string> = new Set(["kind", "x", "y", "by"])

/** All that can be carried, with something lying or in hand somewhere else now. */
const withWhereabouts = (
  things: Carriables,
  id: string,
  at: Loose,
): Carriables => {
  const { litter, bags, towels, cups, trays, keepsakes, linen } = things
  const { luggage, oldKeys, numbers, buckets } = things
  const all = {
    ...{ litter, bags, towels, cups, trays, keepsakes, linen },
    ...{ luggage, oldKeys, numbers, buckets },
  }
  const kind = looseKindOf(things, id)
  if (kind) {
    // What they are goes with them, and how many, or what is on them.
    const what = Object.fromEntries(
      Object.entries(things[kind][id]).filter(([key]) => !WHERE.has(key)),
    )
    return { ...all, [kind]: { ...things[kind], [id]: { ...at, ...what } } }
  }
  return { ...all, litter: { ...litter, [id]: at } }
}

/**
 * What lies about and is in hand after a player's tap. It changes nothing if
 * someone whose tap was settled before it has left it nothing to do.
 */
export const tapLitter = (
  world: World,
  {
    litter,
    bags,
    towels,
    cups,
    trays,
    keepsakes,
    linen,
    luggage,
    oldKeys,
    numbers,
    buckets,
  }: Carriables,
  tap: PickUpTap | PutDownTap | PutBackTap | HangBackTap | TidyAwayTap,
  by: Carrier & Pick<Player, "place">,
  config: Config,
): Carriables => {
  const { id: playerId, place } = by
  const things = {
    ...{ litter, bags, towels, cups, trays, keepsakes, linen },
    ...{ luggage, oldKeys, numbers, buckets },
  }
  const at = whereIs(things, tap.id)
  if (tap.kind === "pickUp") {
    if (at.kind !== "floor") return things
    if (!canPickUp(things, tap.id, by, config)) return things
    return withWhereabouts(things, tap.id, { kind: "carried", by: playerId })
  }
  if (!isHeldBy(at, playerId)) return things
  if (tap.kind === "putDown")
    return withAllPutDown(world, things, by, place, config)
  const ids =
    tap.kind === "tidyAway"
      ? forgottenOf(world, things, playerId, tap)
      : [tap.id]
  return { ...things, litter: withPutAway(litter, ids) }
}

/**
 * What lies about once a player has put down here all that they carry: what was in a basket
 * lies apart, to be seen and picked up one by one.
 */
const withAllPutDown = (
  world: World,
  things: Carriables,
  by: Carrier,
  place: Place,
  config: Config,
): Carriables => {
  const ids = allCarriedBy(things, by.id)
  const spots = hasBasket(by)
    ? spotsAround(world, place, ids.length, config)
    : ids.map(() => place)
  return ids.reduce(
    (all, id, i) =>
      withWhereabouts(
        all,
        id,
        lyingAt(spots[i], sizeOf(world, all, id, config)),
      ),
    things,
  )
}

/**
 * Where something is put down by who leaves from here: where they stand, but
 * at the desk, where guests wait, if they stand behind its counter. Behind it a
 * tap is only for guests, so nobody could pick it up there, and from in front
 * some of it is out of reach.
 */
export const leftAt = ({ counter, desk }: World, place: Place): Place =>
  counter && isWithin(place, counter.behind) ? desk : place

/**
 * What lies about once a player who leaves has put down what they carry, where
 * they stand or as near as others can get at it.
 */
export const withoutLitterOf = (
  world: World,
  {
    litter,
    bags,
    towels,
    cups,
    trays,
    keepsakes,
    linen,
    luggage,
    oldKeys,
    numbers,
    buckets,
  }: Carriables,
  player: Player,
  config: Config,
): Carriables => {
  const things = {
    ...{ litter, bags, towels, cups, trays, keepsakes, linen },
    ...{ luggage, oldKeys, numbers, buckets },
  }
  const place = leftAt(world, player.place)
  return withAllPutDown(world, things, player, place, config)
}

const IN_BOTH_HANDS: readonly Carried[] = [
  ...(["breakfastTray", "emptyTray", "usedTray"] as const),
  ...Object.values(VESSEL_KINDS).flatMap(({ empty, burnt }) => [empty, burnt]),
]
/** Whether it is held in both hands: a tray or a pan, with anything on it or not. */
export const isInBothHands = (kind: Carried): boolean =>
  IN_BOTH_HANDS.includes(kind)
