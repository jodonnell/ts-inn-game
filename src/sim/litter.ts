import type { Config } from "./config"
import { isInReach, isWithin, nearestInReach } from "./reach"
import type { GameState, Player, Whereabouts } from "./state"
import { middleOf, roomAt, type Litter, type Place, type World } from "./world"

/*
 * Things that lay on a floor at first. Most are gone with one press. Those that
 * are carried are picked up into someone's hands, one at a time and a key
 * besides, and put down at their feet or where they belong: the pillow back on
 * its bed, and rubbish in a bin.
 */

/** What is carried, and isn't gone at once: all but the towels, for now. */
export type Carried = "pillow" | Rubbish

/** What goes in a bin. */
export type Rubbish = "bottle" | "tray"

export const isCarried = (kind: Litter["kind"]): kind is Carried =>
  kind !== "towels"

export const isRubbish = (kind: Litter["kind"]): kind is Rubbish =>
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
/** What a tap with rubbish in hand does at the bin of the room it is in. */
export type ThrowAwayTap = Readonly<{
  kind: "throwAway"
  id: string
  thing: Rubbish
  room: string
}>
/** What it does there once the bin is full: nothing. */
export type BinFullTap = Readonly<{ kind: "binFull"; room: string }>
export type LitterTap =
  PickUpTap | PutDownTap | PutBackTap | ThrowAwayTap | BinFullTap

type Litters = Pick<GameState, "litter">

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

/** What lies on the floor of a room now, wherever it lay at first. */
export const litterIn = (
  world: World,
  { litter }: Litters,
  room: string,
): Litter[] =>
  thingsOf(world).flatMap(({ thing }) => {
    const at = litter[thing.id]
    if (at.kind !== "floor") return []
    const lying = { ...thing, x: at.x, y: at.y }
    return roomAt(world, middleOf(lying)) === room ? [lying] : []
  })

/** The things of a room, wherever they are now, that aren't put away. */
export const outOfPlaceIn = (
  world: World,
  { litter }: Litters,
  room: string,
): Litter[] =>
  world.rooms[room].litter.filter(({ id }) => litter[id].kind !== "putAway")

/** The id of what a player carries, if anything. They carry one at a time. */
export const carriedBy = (
  { litter }: Litters,
  playerId: string,
): string | undefined =>
  Object.keys(litter).find((id) => {
    const at = litter[id]
    return at.kind === "carried" && at.by === playerId
  })

/**
 * What a tap with this in hand does with nothing else to act on. Only what is
 * carried is ever in hand: see check.ts.
 */
export const putDownTapOf = (world: World, id: string): PutDownTap => {
  const { kind } = thingOf(world, id).thing
  if (!isCarried(kind)) throw new Error(`Nobody carries "${id}"`)
  return { kind: "putDown", id, thing: kind }
}

/**
 * What a tap with something in hand would do there that is for it alone: put
 * it back on a bed of its own room, if one is in reach.
 */
export const putBackTapOf = (
  world: World,
  id: string,
  place: Place,
  config: Config,
): PutBackTap | null => {
  const { thing, room } = thingOf(world, id)
  if (thing.kind !== "pillow" || roomAt(world, place) !== room) return null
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
  const { kind } = thingOf(world, id).thing
  const room = roomAt(world, place)
  const { bin } = world.rooms[room]
  if (!isRubbish(kind) || !bin || !isInReach(place, bin, config)) return null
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

/** Something lying with its middle at these feet, or as near as whole units go. */
const lyingAt = (world: World, id: string, { x, y }: Place): Whereabouts => {
  const { width, height } = thingOf(world, id).thing
  const half = (size: number) => Math.floor(size / 2)
  return { kind: "floor", x: x - half(width), y: y - half(height) }
}

/**
 * The litter after a player's tap. It changes nothing if someone whose tap was
 * settled before it has left it nothing to do.
 */
export const tapLitter = (
  world: World,
  litter: GameState["litter"],
  tap: PickUpTap | PutDownTap | PutBackTap,
  { id: playerId, place }: Player,
): GameState["litter"] => {
  const at = litter[tap.id]
  if (tap.kind === "pickUp") {
    if (at.kind !== "floor") return litter
    if (!isCarried(thingOf(world, tap.id).thing.kind)) {
      return { ...litter, [tap.id]: { kind: "putAway" } }
    }
    if (carriedBy({ litter }, playerId) !== undefined) return litter
    return { ...litter, [tap.id]: { kind: "carried", by: playerId } }
  }
  if (at.kind !== "carried" || at.by !== playerId) return litter
  const after: Whereabouts =
    tap.kind === "putBack" ? { kind: "putAway" } : lyingAt(world, tap.id, place)
  return { ...litter, [tap.id]: after }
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
 * The litter once a player who leaves has put down what they carry, where they
 * stand or as near as others can get at it.
 */
export const withoutLitterOf = (
  world: World,
  litter: GameState["litter"],
  player: Player,
): GameState["litter"] => {
  const id = carriedBy({ litter }, player.id)
  if (id === undefined) return litter
  const place = leftAt(world, player.place)
  return { ...litter, [id]: lyingAt(world, id, place) }
}
