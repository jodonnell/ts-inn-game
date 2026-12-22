import { CONFIG, type Config } from "./config"
import { isInReach, isWithin, nearestInReach } from "./reach"
import type { GameState, Loose, Player, Whereabouts } from "./state"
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
 * hands, one at a time and a key besides, and put down at their feet or where
 * they belong: the pillow back on its bed, the towels back on their rail, and
 * rubbish in a bin. A bin's bag is taken out of it, and a towel out of the supply
 * closet (see towels.ts), and both are carried and put down like them.
 */

/**
 * What is carried: everything that lay on a floor at first, `towels` of a room
 * among it, bags, and the `towel` that is from the closet.
 */
export type Carried = Litter["kind"] | "bag" | "towel"

/** Something lying on a floor now, whatever it is. */
export type Lying = Rect & Readonly<{ id: string; kind: Carried }>

/** What goes in a bin. */
export type Rubbish = "bottle" | "tray"

export const isRubbish = (kind: Lying["kind"]): kind is Rubbish =>
  kind === "bottle" || kind === "tray"

/** What a tap at something on the floor does. */
export type PickUpTap = Readonly<{ kind: "pickUp"; id: string }>
/** What a tap with something in hand does, with nothing else to act on. */
export type PutDownTap = Readonly<{
  kind: "putDown"
  id: string
  thing: Carried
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
/** What a tap with a bag in hand does at the big bin in the street. */
export type DumpTap = Readonly<{ kind: "dump"; id: string }>
export type LitterTap =
  | PickUpTap
  | PutDownTap
  | PutBackTap
  | HangBackTap
  | ThrowAwayTap
  | BinFullTap
  | TakeOutTap
  | DumpTap

/** Where all that can be carried is. */
type Litters = Pick<GameState, "litter" | "bags" | "towels">

const isBag = ({ bags }: Pick<GameState, "bags">, id: string) =>
  Object.hasOwn(bags, id)
const isTowel = ({ towels }: Pick<GameState, "towels">, id: string) =>
  Object.hasOwn(towels, id)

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
 * of the inn in order, and then bags and towels in the order they were taken out.
 */
export const litterIn = (
  world: World,
  { litter, bags, towels }: Litters,
  room: string,
  { bagSize, towel }: Config = CONFIG,
): Lying[] => {
  const things = thingsOf(world).flatMap(({ thing }): Lying[] => {
    const at = litter[thing.id]
    return at.kind === "floor" ? [{ ...thing, x: at.x, y: at.y }] : []
  })
  const lyingOf = (
    kind: "bag" | "towel",
    all: Readonly<Record<string, Loose>>,
    size: Readonly<{ width: number; height: number }>,
  ) =>
    Object.entries(all).flatMap(([id, at]): Lying[] =>
      at.kind === "floor" ? [{ id, kind, x: at.x, y: at.y, ...size }] : [],
    )
  return [
    ...things,
    ...lyingOf("bag", bags, bagSize),
    ...lyingOf("towel", towels, towel.size),
  ].filter((lying) => roomAt(world, middleOf(lying)) === room)
}

/** The things of a room, wherever they are now, that aren't put away. */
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
  return things.litter[id]
}

/**
 * The id of what a player carries, if anything. They carry one thing at a time.
 */
export const carriedBy = (
  things: Litters,
  playerId: string,
): string | undefined =>
  [things.litter, things.bags, things.towels]
    .flatMap((all) => Object.entries<Whereabouts>(all))
    .find(([, at]) => at.kind === "carried" && at.by === playerId)?.[0]

/** What something that can be carried is. */
export const kindOf = (
  world: World,
  things: Pick<GameState, "bags" | "towels">,
  id: string,
): Carried => {
  if (isBag(things, id)) return "bag"
  return isTowel(things, id) ? "towel" : thingOf(world, id).thing.kind
}

/**
 * What a tap with this in hand does with nothing else to act on. Only what is
 * carried is ever in hand: see check.ts.
 */
export const putDownTapOf = (
  world: World,
  things: Pick<GameState, "bags" | "towels">,
  id: string,
): PutDownTap => ({
  kind: "putDown",
  id,
  thing: kindOf(world, things, id),
})

/**
 * What a tap with something in hand would do there that is for it alone: put
 * the pillow back on a bed of its own room, or hang the towels back on the rail
 * of its bathroom, if that is in reach.
 */
export const putBackTapOf = (
  world: World,
  id: string,
  place: Place,
  config: Config,
): PutBackTap | HangBackTap | null => {
  const found = thingsIn(world).get(id)
  if (!found) return null
  const { thing, room } = found
  const here = roomAt(world, place)
  if (thing.kind === "towels") {
    const { rail } = world.rooms[here]
    const isOwn = here === world.guestRooms[room]?.bathroom
    const isThere = isOwn && rail && isInReach(place, rail, config)
    return isThere ? { kind: "hangBack", id, room: here } : null
  }
  if (thing.kind !== "pillow" || here !== room) return null
  const beds = world.rooms[room].fixtures.filter(({ type }) => type === "bed")
  const bed = nearestInReach(place, beds, config)
  return bed ? { kind: "putBack", id, thing: thing.kind, bed: bed.id } : null
}

/**
 * What a tap with something in hand would do at the bin of the room one is in,
 * if it is in reach: drop it in if it is rubbish, which goes in any room's.
 */
export const binTapOf = (
  world: World,
  { bins }: Pick<GameState, "bins">,
  id: string,
  place: Place,
  config: Config,
): ThrowAwayTap | BinFullTap | null => {
  const kind = thingsIn(world).get(id)?.thing.kind
  const room = roomAt(world, place)
  const { bin } = world.rooms[room]
  if (!kind || !isRubbish(kind) || !bin || !isInReach(place, bin, config))
    return null
  return bins[room] < config.binHolds
    ? { kind: "throwAway", id, thing: kind, room }
    : { kind: "binFull", room }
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
 * nothing if someone whose tap was settled before it has emptied the bin.
 */
export const takeOut = (
  { bins, bags }: Pick<GameState, "bins" | "bags">,
  { room }: TakeOutTap,
  playerId: string,
  step: number,
): Pick<GameState, "bins" | "bags"> => {
  if (bins[room] === 0) return { bins, bags }
  return {
    bins: { ...bins, [room]: 0 },
    bags: { ...bags, [bagIdOf(room, step)]: { kind: "carried", by: playerId } },
  }
}

/**
 * What a tap with something in hand would do at the big bin of the room one is
 * in, if it is in reach: throw it in for good, if it is a bag. It never fills.
 */
export const dumpTapOf = (
  world: World,
  things: Pick<GameState, "bags">,
  id: string,
  place: Place,
  config: Config,
): DumpTap | null => {
  const { dumpster } = world.rooms[roomAt(world, place)]
  if (!isBag(things, id) || !dumpster || !isInReach(place, dumpster, config))
    return null
  return { kind: "dump", id }
}

/**
 * The bags after a player throws one in the big bin: without it, if they still
 * carry it. So a bag is thrown away only once.
 */
export const dumpBag = (
  bags: GameState["bags"],
  { id }: DumpTap,
  playerId: string,
): GameState["bags"] => {
  const at = Object.hasOwn(bags, id) ? bags[id] : undefined
  if (at?.kind !== "carried" || at.by !== playerId) return bags
  return Object.fromEntries(
    Object.entries(bags).filter(([each]) => each !== id),
  )
}

/** How wide and deep something that can be carried is. */
const sizeOf = (
  world: World,
  things: Litters,
  id: string,
  { bagSize, towel }: Config,
) => {
  if (isBag(things, id)) return bagSize
  return isTowel(things, id) ? towel.size : thingOf(world, id).thing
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
  at: Whereabouts,
): Litters => {
  const { litter, bags, towels } = things
  if (at.kind !== "putAway" && isBag(things, id))
    return { litter, bags: { ...bags, [id]: at }, towels }
  if (at.kind !== "putAway" && isTowel(things, id))
    return { litter, bags, towels: { ...towels, [id]: at } }
  return { litter: { ...litter, [id]: at }, bags, towels }
}

/**
 * What lies about and is in hand after a player's tap. It changes nothing if
 * someone whose tap was settled before it has left it nothing to do.
 */
export const tapLitter = (
  world: World,
  { litter, bags, towels }: Litters,
  tap: PickUpTap | PutDownTap | PutBackTap | HangBackTap,
  { id: playerId, place }: Player,
  config: Config,
): Litters => {
  const things = { litter, bags, towels }
  const at = whereIs(things, tap.id)
  if (tap.kind === "pickUp") {
    if (at.kind !== "floor") return things
    if (carriedBy(things, playerId) !== undefined) return things
    return withWhereabouts(things, tap.id, { kind: "carried", by: playerId })
  }
  if (at.kind !== "carried" || at.by !== playerId) return things
  const after: Whereabouts =
    tap.kind === "putBack" || tap.kind === "hangBack"
      ? { kind: "putAway" }
      : lyingAt(world, things, tap.id, place, config)
  return withWhereabouts(things, tap.id, after)
}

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
  { litter, bags, towels }: Litters,
  player: Player,
  config: Config,
): Litters => {
  const things = { litter, bags, towels }
  const id = carriedBy(things, player.id)
  if (id === undefined) return things
  const place = leftAt(world, player.place)
  return withWhereabouts(things, id, lyingAt(world, things, id, place, config))
}
