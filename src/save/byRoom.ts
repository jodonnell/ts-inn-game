import { isAsleep, isOffFeet } from "@/src/sim/beds"
import { isMudPatch } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { thingOf } from "@/src/sim/litter"
import { isWithin } from "@/src/sim/reach"
import type { GameState, Guest, Loose, Mud, Whereabouts } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import {
  findRoom,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"

/*
 * A save keeps places by room: the room something is in, and where in it from
 * the room's top left corner. So a game goes on in the same spot of the same
 * room, wherever the room is in the inn by then.
 */

/** A place as a save keeps it. */
export type RoomPlace = Readonly<{ room: string; x: number; y: number }>

/** A place by its room, which is the one `at` is in. */
const byRoom = (world: World, place: Place, at: Place = place): RoomPlace => {
  const room = roomAt(world, at)
  const corner = world.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

/** The size of something that lay on a floor at first. */
const sizeOf = (world: World, id: string) => {
  const { width, height } = thingOf(world, id).thing
  return { width, height }
}

/** Each thing, with what lies on a floor as `place` has it: a room says that it does. */
const withThingsPlaced = (
  things: Readonly<Record<string, Whereabouts>>,
  place: (id: string, lying: Place) => RoomPlace,
) =>
  Object.fromEntries(
    Object.entries(things).map(([id, at]) => [
      id,
      at.kind === "floor" ? place(id, at) : at,
    ]),
  )

/** Bags or towels of a size, by the room each lies in. */
const looseByRoom = (
  world: World,
  loose: Readonly<Record<string, Loose>>,
  size: Readonly<{ width: number; height: number }>,
) =>
  withThingsPlaced(loose, (_, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...size })),
  )

/** Without what is where it belongs, as most things are: that keeps codes short. */
const notPutAway = (litter: GameState["litter"]) =>
  Object.fromEntries(
    Object.entries(litter).filter(([, { kind }]) => kind !== "putAway"),
  )

/** All things of this inn, put away. */
const allPutAway = ({ rooms }: World): GameState["litter"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ litter }) =>
      litter.map(({ id }) => [id, { kind: "putAway" }]),
    ),
  )

/** The bins of this inn, each with nothing in it. */
const noneFull = ({ rooms }: World): GameState["bins"] =>
  Object.fromEntries(
    Object.entries(rooms).flatMap(([id, { bin }]) => (bin ? [[id, 0]] : [])),
  )

/** What JSON leaves out if there is nothing in it, which keeps codes short too. */
const orNothing = <T extends object>(things: T): T | undefined =>
  Object.keys(things).length > 0 ? things : undefined

/** What is so for most guests most of the time. */
const USUAL_GUEST = {
  ...{ asked: false, moved: false, wrong: null, looked: 0 },
  ...{ wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} satisfies Partial<Guest>

/** What is so for most of what is worked on. */
const NOT_BEGUN = { work: 0 }

/** What is so for most mud. */
const USUAL_MUD = { ...CONFIG.mudPatch, work: 0 } satisfies Partial<Mud>

/**
 * Without what is as usual, which a save says nothing of. What could be, but isn't,
 * comes first, so that the same game is always written the same.
 */
const butUsual = <T extends object>(each: T, usual: Partial<T>): Partial<T> => {
  const all = { ...usual, ...each }
  return Object.fromEntries(
    Object.entries(all).filter(
      ([field, value]) =>
        !Object.hasOwn(usual, field) || value !== usual[field as keyof T],
    ),
  ) as Partial<T>
}

/**
 * How tired a guest is, how much they want to get out, and how much a coffee if they
 * drink any, as only the numbers one after another: that keeps codes short too.
 */
const withMetersInARow = <T extends Pick<Guest, "tired" | "restless">>({
  tired,
  restless,
  craving,
  ...guest
}: T & Pick<Guest, "craving">) => ({
  ...guest,
  meters: [
    ...[tired.level, tired.at, tired.rises, tired.falls],
    ...[restless, craving].flatMap((each) =>
      each ? [each.level, each.at, each.rises] : [],
    ),
  ],
})

type Rowed = Pick<Guest, "doing"> & Readonly<{ meters: readonly unknown[] }>
/** The same guest with each by its name. It throws if there are too few or too many. */
const withMetersNamed = <T extends Rowed>({ meters, ...guest }: T) => {
  if (meters.length !== 7 && meters.length !== 10)
    throw new Error(`No meters: ${meters.length}`)
  const [level, at, rises, falls] = meters
  const from = (first: number) => ({
    ...{ level: meters[first], at: meters[first + 1] },
    rises: meters[first + 2],
  })
  return {
    ...guest,
    // Who is asleep gets less tired.
    tired: { level, at, isFalling: isAsleep(guest), rises, falls },
    restless: from(4),
    ...(meters.length === 10 && { craving: from(7) }),
  }
}

/**
 * Everybody's place, all mud's and all that lies on a floor, by their room, as
 * a save keeps them.
 */
export const placedByRoom = (world: World, state: GameState) => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: byRoom(world, player.place),
  })),
  guests: state.guests.map((guest) => ({
    ...butUsual(withMetersInARow(guest), USUAL_GUEST),
    place: byRoom(world, guest.place),
  })),
  // Mud is in the room its middle is in.
  mud: state.mud.map((mud) => ({
    ...butUsual(mud, USUAL_MUD),
    ...byRoom(world, mud, middleOf(mud)),
  })),
  // One that isn't there is shut.
  doors: butUsual(
    state.doors,
    Object.fromEntries(Object.keys(state.doors).map((id) => [id, false])),
  ),
  // So is what lies on a floor.
  litter: withThingsPlaced(notPutAway(state.litter), (id, lying) =>
    byRoom(world, lying, middleOf({ ...lying, ...sizeOf(world, id) })),
  ),
  // Mostly nobody is at work on them.
  fixtures: Object.fromEntries(
    Object.entries(state.fixtures).map(([id, each]) => [
      id,
      butUsual(each, NOT_BEGUN),
    ]),
  ),
  fire: butUsual(state.fire, NOT_BEGUN),
  // One that isn't there is empty.
  bins: butUsual(state.bins, noneFull(world)),
  // Mostly there are none.
  bags: orNothing(looseByRoom(world, state.bags, CONFIG.bagSize)),
  towels: orNothing(looseByRoom(world, state.towels, CONFIG.towel.size)),
  cups: orNothing(looseByRoom(world, state.cups, CONFIG.coffee.cupSize)),
})

/** Where something kept by its room is in this inn. */
const inInn = <T extends RoomPlace>(world: World, { room, ...rest }: T) => {
  if (!Object.hasOwn(world.rooms, room)) {
    throw new Error(`There is no room "${room}"`)
  }
  if (!Number.isInteger(rest.x) || !Number.isInteger(rest.y)) {
    throw new Error(`No place: ${rest.x}, ${rest.y}`)
  }
  const corner = world.rooms[room]
  return { ...rest, x: corner.x + rest.x, y: corner.y + rest.y }
}

type Placed = Readonly<{ place: RoomPlace }>

/** Which doors of this inn are open in a save. One it doesn't have open is closed. */
const openDoorsIn = (world: World, doors: unknown): GameState["doors"] => {
  const saved = (doors ?? {}) as Readonly<Record<string, unknown>>
  return Object.fromEntries(
    Object.values(world.rooms).flatMap((room) =>
      room.doors.map(({ id }) => [id, saved[id] === true]),
    ),
  )
}

/** How far apart the spots are that somebody stuck may be put on. */
const STEP = CONFIG.unitsPerTile / 8

/**
 * The spots of a room where somebody can stand, with these doors open: one
 * every STEP across it, in order.
 */
const standingSpotsIn = (
  world: World,
  doors: GameState["doors"],
  room: string,
): Place[] => {
  const { x, y, width, height } = world.rooms[room]
  const spots: Place[] = []
  for (let across = x; across < x + width; across += STEP) {
    for (let down = y; down < y + height; down += STEP) {
      const spot = { x: across, y: down }
      if (
        findRoom(world, spot) === room &&
        !isStuckIn(world, doors, spot, CONFIG)
      ) {
        spots.push(spot)
      }
    }
  }
  return spots
}

const squaredDistance = (one: Place, other: Place) =>
  (one.x - other.x) ** 2 + (one.y - other.y) ** 2

type Patch = Place & Readonly<{ width: number; height: number }>

/**
 * Whether mud lies on nothing: its middle, by which the game knows its room,
 * isn't in that room any more, or something of the room stands on it. Only a
 * patch that is right but for where it lies: the check of the state refuses
 * any other.
 */
const isOnNothing = (world: World, room: string, mud: unknown) => {
  if (!isMudPatch(CONFIG)(mud)) return false
  const middle = middleOf(mud as Patch)
  const { furniture, fixtures } = world.rooms[room]
  return (
    findRoom(world, middle) !== room ||
    [...furniture, ...fixtures].some((thing) => isWithin(middle, thing))
  )
}

/**
 * Everybody, all mud and all that lies on a floor, where they are in this inn,
 * from the state of a save that nothing has checked yet. It throws if a room isn't in this inn. All is in
 * the order it was, so the same game is always written the same.
 *
 * Nobody is stuck: whoever can't stand where they were, as their room changed,
 * is put on its nearest spot where they can. Who is in bed or on a chair stays there. Somebody in the doorway of an open
 * door can. Mud on nothing is gone. The doors are this inn's.
 */
export const placedInInn =
  (world: World) => (state: Readonly<Record<string, unknown>>) => {
    const doors = openDoorsIn(world, state.doors)
    const canStand = (room: string, spot: Place) =>
      findRoom(world, spot) === room && !isStuckIn(world, doors, spot, CONFIG)
    // Found once for each room, and only for those somebody is stuck in.
    const spotsIn = new Map<string, Place[]>()
    /**
     * The spot of a room nearest to this place where somebody can stand: the
     * place itself, if they can. If there is none, which no room the world
     * check lets through has, it stays.
     */
    const standingSpot = (room: string, place: Place): Place => {
      if (canStand(room, place)) return place
      const spots = spotsIn.get(room) ?? standingSpotsIn(world, doors, room)
      spotsIn.set(room, spots)
      return (
        spots.reduce<Place | undefined>(
          (best, spot) =>
            best && squaredDistance(best, place) <= squaredDistance(spot, place)
              ? best
              : spot,
          undefined,
        ) ?? place
      )
    }
    const thingsInInn = (things: unknown) =>
      Object.fromEntries(
        Object.entries(
          (things ?? {}) as Readonly<Record<string, Partial<RoomPlace>>>,
        ).map(([id, at]) => [
          id,
          at.room === undefined
            ? at
            : { kind: "floor", ...inInn(world, at as RoomPlace) },
        ]),
      )
    const withPlace = <T extends Placed>(each: T) => ({
      ...each,
      place: standingSpot(each.place.room, inInn(world, each.place)),
    })
    return {
      ...state,
      // Those of this inn: a new one is shut, and one there is no more is gone.
      doors,
      players: (state.players as readonly Placed[]).map(withPlace),
      guests: (state.guests as readonly (Placed & Rowed)[]).map((saved) => {
        const each = { ...USUAL_GUEST, ...withMetersNamed(saved) }
        // Nobody can stand there.
        return isOffFeet(each)
          ? { ...each, place: inInn(world, each.place) }
          : withPlace(each)
      }),
      mud: (state.mud as readonly RoomPlace[]).flatMap((each) => {
        const placed = inInn(world, { ...USUAL_MUD, ...each })
        return isOnNothing(world, each.room, placed) ? [] : [placed]
      }),
      // What a save doesn't have is put away.
      litter: { ...allPutAway(world), ...thingsInInn(state.litter) },
      fixtures: Object.fromEntries(
        Object.entries(state.fixtures as Partial<GameState["fixtures"]>).map(
          ([id, each]) => [id, { ...NOT_BEGUN, ...each }],
        ),
      ),
      fire: { ...NOT_BEGUN, ...(state.fire as Partial<GameState["fire"]>) },
      bins: { ...noneFull(world), ...(state.bins as GameState["bins"]) },
      bags: thingsInInn(state.bags),
      towels: thingsInInn(state.towels),
      cups: thingsInInn(state.cups),
    }
  }
