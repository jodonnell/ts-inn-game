import { CONFIG, type Config } from "./config"
import { isUsedCup } from "./cups"
import { isInReach, isWithin } from "./reach"
import type { GameState, Linen, Loose, Player, Whereabouts } from "./state"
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
 * coffee, an `emptyCup`, and the linen of a bed.
 */
export type Carried =
  | Litter["kind"]
  | "bag"
  | "bigBag"
  | "towel"
  | "usedTowels"
  | "wetTowels"
  | "cup"
  | "emptyCup"
  | "usedLinen"
  | "wetLinen"
  | "cleanLinen"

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
  /** All of it, if they have both sheets and towels in hand. */
  thing: Carried | "linenAndTowels"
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

/** Where all that can be carried is. */
type Litters = Pick<GameState, "litter" | "bags" | "towels" | "cups" | "linen">

const isBag = ({ bags }: Pick<GameState, "bags">, id: string) =>
  Object.hasOwn(bags, id)
const isTowel = ({ towels }: Pick<GameState, "towels">, id: string) =>
  Object.hasOwn(towels, id)
const isCup = ({ cups }: Pick<GameState, "cups">, id: string) =>
  Object.hasOwn(cups, id)

const isLinen = ({ linen }: Pick<GameState, "linen">, id: string) =>
  Object.hasOwn(linen, id)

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

/** What a bag is, by its id. */
export const bagKindOf = (id: string) => (isBigBag(id) ? "bigBag" : "bag")

/** How wide and deep a bag is, by its id. */
export const bagSizeOf = (id: string, { bagSize, bigBagSize }: Config) =>
  isBigBag(id) ? bigBagSize : bagSize

const cupKindOf = (id: string) => (isUsedCup(id) ? "emptyCup" : "cup")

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

const thingsOf = (world: World) => [...thingsIn(world).values()]

/** Something that lay on a floor at first, by its id. It throws for no such thing. */
export const thingOf = (world: World, id: string): Belonging => {
  const found = thingsIn(world).get(id)
  if (!found) throw new Error(`There is no "${id}" in this inn`)
  return found
}

/**
 * What lies on the floor of a room now, wherever it lay at first: the things
 * of the inn in order, and then bags, towels, cups and linen in the order they were taken out.
 */
export const litterIn = (
  world: World,
  { litter, bags, towels, cups, linen }: Litters,
  room: string,
  config: Config = CONFIG,
): Lying[] => {
  const things = thingsOf(world).flatMap(({ thing }): Lying[] => {
    const at = litter[thing.id]
    return at.kind === "floor" ? [{ ...thing, x: at.x, y: at.y }] : []
  })
  const lyingOf = (
    kindOf: (id: string) => Carried,
    all: Readonly<Record<string, Loose>>,
    sizeOf: (id: string) => Readonly<{ width: number; height: number }>,
  ) =>
    Object.entries(all).flatMap(([id, at]): Lying[] =>
      at.kind === "floor"
        ? [
            {
              ...{ id, kind: kindOf(id) },
              ...{ x: at.x, y: at.y },
              ...{ width: sizeOf(id).width, height: sizeOf(id).height },
            },
          ]
        : [],
    )
  return [
    ...things,
    ...lyingOf(bagKindOf, bags, (id) => bagSizeOf(id, config)),
    ...lyingOf(
      (id) => TOWEL_KINDS[towels[id].is],
      towels,
      () => config.towel.size,
    ),
    ...lyingOf(cupKindOf, cups, () => config.coffee.cupSize),
    ...lyingOf(
      (id) => LINEN_KINDS[linen[id].is],
      linen,
      () => config.linen.size,
    ),
  ].filter((lying) => roomAt(world, middleOf(lying)) === room)
}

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
const whereIs = (things: Litters, id: string): Whereabouts => {
  if (isBag(things, id)) return things.bags[id]
  if (isTowel(things, id)) return things.towels[id]
  if (isCup(things, id)) return things.cups[id]
  if (isLinen(things, id)) return things.linen[id]
  return things.litter[id]
}

/**
 * The ids of all that a player carries. They carry one thing at a time, or sheets and
 * towels from the closet or on the way there together.
 */
export const allCarriedBy = (things: Litters, playerId: string): string[] =>
  [things.litter, things.bags, things.linen, things.towels, things.cups]
    .flatMap((all) => Object.entries<Whereabouts>(all))
    .filter(([, at]) => at.kind === "carried" && at.by === playerId)
    .map(([id]) => id)

/** The first of them, if any. */
export const carriedBy = (
  things: Litters,
  playerId: string,
): string | undefined => allCarriedBy(things, playerId)[0]

/** Whether all that a player has in hand, if anything, is sheets or towels. */
export const hasOnlyLaundry = (things: Litters, playerId: string): boolean =>
  allCarriedBy(things, playerId).every(
    (id) => isLinen(things, id) || isTowel(things, id),
  )

/** Whether there is a hand free for something lying about. */
export const canPickUp = (
  things: Litters,
  id: string,
  playerId: string,
): boolean => {
  const held = allCarriedBy(things, playerId)
  if (held.length === 0) return true
  const kinds = [isLinen, isTowel]
  return kinds.some(
    (isOne) =>
      isOne(things, id) &&
      held.every((each) =>
        kinds.some((is) => is !== isOne && is(things, each)),
      ),
  )
}

/** What something that can be carried is. */
export const kindOf = (
  world: World,
  things: Pick<GameState, "bags" | "towels" | "cups" | "linen">,
  id: string,
): Carried => {
  if (isBag(things, id)) return bagKindOf(id)
  if (isCup(things, id)) return cupKindOf(id)
  if (isLinen(things, id)) return LINEN_KINDS[things.linen[id].is]
  return isTowel(things, id)
    ? TOWEL_KINDS[things.towels[id].is]
    : thingOf(world, id).thing.kind
}

/**
 * What a tap with these in hand does with nothing else to act on: put all of it down.
 * Only what is carried is ever in hand: see check.ts.
 */
export const putDownTapOf = (
  world: World,
  things: Pick<GameState, "bags" | "towels" | "cups" | "linen">,
  [id, ...others]: readonly string[],
): PutDownTap => ({
  ...{ kind: "putDown", id },
  thing: others.length > 0 ? "linenAndTowels" : kindOf(world, things, id),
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

/**
 * The places of a room that are for what somebody has in hand, each with what a
 * tap beside it does: a bed of its own room for the pillow, the rail of their
 * room's bathroom for the towels, a piece of its furniture for what a guest
 * forgot, any bin for rubbish, though a full one takes nothing, and the big bin, which never fills, for a bag. A big can is for a bag too,
 * but for no big one. For sheets and towels see laundry.ts.
 */
export const placesFor = (
  world: World,
  state: Pick<GameState, "bins" | "cans" | "bags">,
  id: string,
  room: string,
  { binHolds, canHolds }: Config,
): (Rect & Readonly<{ tap: PlaceTap }>)[] => {
  const { bins, cans, bags } = state
  const { bin, dumpster, can, rail, fixtures, furniture } = world.rooms[room]
  if (isBag({ bags }, id)) {
    const tap: PlaceTap =
      cans[room] < canHolds
        ? { kind: "putInCan", id, room }
        : { kind: "canFull", room }
    return [
      ...(dumpster
        ? [{ ...dumpster, tap: { kind: "dump", id } as const }]
        : []),
      ...(can && !isBigBag(id) ? [{ ...can, tap }] : []),
    ]
  }
  const found = thingsIn(world).get(id)
  if (!found) return []
  const { kind } = found.thing
  if (isRubbish(kind)) {
    if (!bin) return []
    const tap: PlaceTap =
      bins[room] < binHolds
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

/**
 * What is in hand and in bins after a player drops something in one. It
 * changes nothing if someone whose tap was settled before it has filled it.
 */
export const throwAway = (
  { litter, bins }: Pick<GameState, "litter" | "bins">,
  { id, room }: ThrowAwayTap,
  playerId: string,
  config: Config,
): Pick<GameState, "litter" | "bins"> => {
  const at = litter[id]
  const isHeld = at.kind === "carried" && at.by === playerId
  if (!isHeld || bins[room] >= config.binHolds) return { litter, bins }
  return {
    litter: { ...litter, [id]: { kind: "putAway" } },
    bins: { ...bins, [room]: bins[room] + 1 },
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
  const without = withoutBag(bags, id, playerId)
  if (without === bags) return { cans, bags }
  return { cans: { ...cans, [room]: cans[room] + 1 }, bags: without }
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
  return {
    cans: { ...cans, [room]: 0 },
    bags: { ...bags, [id]: { kind: "carried", by: playerId } },
  }
}

/** The bags without this one, if this player still carries it. */
const withoutBag = (
  bags: GameState["bags"],
  id: string,
  playerId: string,
): GameState["bags"] => {
  const at = Object.hasOwn(bags, id) ? bags[id] : undefined
  if (at?.kind !== "carried" || at.by !== playerId) return bags
  return Object.fromEntries(
    Object.entries(bags).filter(([each]) => each !== id),
  )
}

/**
 * The bags after a player throws one in the big bin: without it, if they still
 * carry it. So a bag is thrown away only once.
 */
export const dumpBag = (
  bags: GameState["bags"],
  { id }: DumpTap,
  playerId: string,
): GameState["bags"] => withoutBag(bags, id, playerId)

/** How wide and deep something that can be carried is. */
const sizeOf = (world: World, things: Litters, id: string, config: Config) => {
  if (isBag(things, id)) return bagSizeOf(id, config)
  if (isCup(things, id)) return config.coffee.cupSize
  if (isLinen(things, id)) return config.linen.size
  return isTowel(things, id) ? config.towel.size : thingOf(world, id).thing
}

/** Something lying with its middle at these feet, or as near as whole units go. */
const lyingAt = (
  world: World,
  things: Litters,
  id: string,
  { x, y }: Place,
  config: Config,
): Loose => {
  const { width, height } = sizeOf(world, things, id, config)
  const half = (size: number) => Math.floor(size / 2)
  return { kind: "floor", x: x - half(width), y: y - half(height) }
}

/** The same, with something somewhere else now. Only things are put away. */
const withWhereabouts = (
  things: Litters,
  id: string,
  at: Exclude<Whereabouts, Readonly<{ kind: "used" | "inWash" }>>,
): Litters => {
  const { litter, bags, towels, cups, linen } = things
  const all = { litter, bags, towels, cups, linen }
  if (at.kind !== "putAway") {
    if (isBag(things, id)) return { ...all, bags: { ...bags, [id]: at } }
    if (isTowel(things, id)) {
      const { is, count } = towels[id]
      return { ...all, towels: { ...towels, [id]: { ...at, is, count } } }
    }
    if (isCup(things, id)) return { ...all, cups: { ...cups, [id]: at } }
    if (isLinen(things, id)) {
      const { is } = linen[id]
      return { ...all, linen: { ...linen, [id]: { ...at, is } } }
    }
  }
  return { ...all, litter: { ...litter, [id]: at } }
}

/**
 * What lies about and is in hand after a player's tap. It changes nothing if
 * someone whose tap was settled before it has left it nothing to do.
 */
export const tapLitter = (
  world: World,
  { litter, bags, towels, cups, linen }: Litters,
  tap: PickUpTap | PutDownTap | PutBackTap | HangBackTap | TidyAwayTap,
  { id: playerId, place }: Pick<Player, "id" | "place">,
  config: Config,
): Litters => {
  const things = { litter, bags, towels, cups, linen }
  const at = whereIs(things, tap.id)
  if (tap.kind === "pickUp") {
    if (at.kind !== "floor") return things
    if (!canPickUp(things, tap.id, playerId)) return things
    return withWhereabouts(things, tap.id, { kind: "carried", by: playerId })
  }
  if (at.kind !== "carried" || at.by !== playerId) return things
  return tap.kind === "putDown"
    ? withAllPutDown(world, things, playerId, place, config)
    : withWhereabouts(things, tap.id, { kind: "putAway" })
}

/** What lies about once a player has put down here all that they carry. */
const withAllPutDown = (
  world: World,
  things: Litters,
  playerId: string,
  place: Place,
  config: Config,
): Litters =>
  allCarriedBy(things, playerId).reduce(
    (all, id) =>
      withWhereabouts(all, id, lyingAt(world, all, id, place, config)),
    things,
  )

/**
 * Where something is put down by who leaves from here: where they stand, but
 * at the desk, where guests wait, if they stand behind its counter. Behind it a
 * tap is only for guests, so nobody could pick it up there, and from in front
 * some of it is out of reach.
 */
const leftAt = ({ counter, desk }: World, place: Place): Place =>
  counter && isWithin(place, counter.behind) ? desk : place

/**
 * What lies about once a player who leaves has put down what they carry, where
 * they stand or as near as others can get at it.
 */
export const withoutLitterOf = (
  world: World,
  { litter, bags, towels, cups, linen }: Litters,
  player: Player,
  config: Config,
): Litters => {
  const things = { litter, bags, towels, cups, linen }
  const place = leftAt(world, player.place)
  return withAllPutDown(world, things, player.id, place, config)
}
