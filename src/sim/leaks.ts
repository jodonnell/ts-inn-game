import { bedOf, isAsleep, isInBed, withBedUnmade } from "./beds"
import { bucketIdsOf, bucketUnder, standingAt } from "./buckets"
import { dayOf, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { isInSuite } from "./intruding"
import { isBusy } from "./minding"
import { LEAK, roofPuddleId, withPatch } from "./mud"
import { isClosed } from "./openRooms"
import { deal, seedRandom } from "@/src/shared/sim/random"
import { isNear, isWithin } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { isStuck } from "./walking"
import { rainOn } from "./weather"
import {
  distance,
  findRoom,
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The roof, which leaks in some of the rain of later days: see laterEvents.ts. It drips in
 * more places than there are buckets, one after another, over floors and guests' beds. What
 * drips into no bucket makes puddles, which are mopped up like mud, or soaks the bed.
 * A bucket fills up, and is emptied out in the street: see bucketTaps.ts.
 * It all stops with the rain, and the buckets are gone the next day.
 */

/** Somewhere that the roof can leak. */
export type LeakSpot = Place &
  Readonly<{
    /** Unique in the whole inn. */
    id: string
    room: string
    /** The id of the bed that it is over. It is missing over a floor. */
    bed?: string
  }>

/**
 * How many steps there are from one drop to the next, and after what share of them it lands,
 * for all who draw it or hear it. Each leak is so much of a round behind the one before.
 */
export const DROP = { everySteps: 16, lands: 0.69, behind: 0.37 }

/** How many rounds a leak has gone by a step, given which one of them it is. */
export const roundsOf = (step: number, index: number): number =>
  step / DROP.everySteps + index * DROP.behind

/** Worked out once for each world, as it never changes. */
const known = new WeakMap<World, readonly LeakSpot[]>()

const hallwayOf = (world: World): string | undefined => {
  const [first] = Object.values(world.guestRooms)
  return first && roomAt(world, first.hallwayEntrance)
}

/** The spots over open floor of a room, a tile apart, clear of its doors and the desk. */
const overFloorOf = (
  world: World,
  room: string,
  config: Config,
): readonly LeakSpot[] => {
  const { unitsPerTile: tile, reach, playerHalfSize } = config
  const { floors, doors } = world.rooms[room]
  const { counter } = world
  return floors
    .flatMap(({ x, y, width, height }) =>
      Array.from({ length: Math.floor(width / tile) }, (_, right) =>
        Array.from({ length: Math.floor(height / tile) }, (__, down) => ({
          x: x + (right + 0.5) * tile,
          y: y + (down + 0.5) * tile,
        })),
      ).flat(),
    )
    .filter(
      (spot) =>
        !isStuck(spot, world.rooms[room], config) &&
        !doors.some((door) => isNear(spot, door, reach + playerHalfSize)) &&
        !(
          counter &&
          [counter.behind, counter.front].some((area) => isWithin(spot, area))
        ),
    )
    .map((spot, i) => ({ ...spot, id: `${LEAK}${room}-${i}`, room }))
}

/** Every spot at which the roof can leak. */
export const leakSpots = (
  world: World,
  config: Config,
): readonly LeakSpot[] => {
  const before = known.get(world)
  if (before) return before
  const beds = Object.keys(world.guestRooms).flatMap((room): LeakSpot[] => {
    const bed = bedOf(world, room)
    if (!bed) return []
    // Near its foot, where somebody beside that reaches a bucket on it
    const x = bed.x + bed.width / 2
    const y = bed.y + bed.height - config.unitsPerTile / 2
    return [{ x, y, id: `${LEAK}${room}-bed`, room, bed: bed.id }]
  })
  const open = new Set([hallwayOf(world), roomAt(world, world.desk)])
  const spots = [
    ...beds,
    ...[...open].flatMap((room) =>
      room === undefined ? [] : overFloorOf(world, room, config),
    ),
  ]
  known.set(world, spots)
  return spots
}

const spotWith = (world: World, id: string, config: Config) =>
  leakSpots(world, config).find((spot) => spot.id === id)

/** Those that drip now, and can be got at. */
export const drippingIn = (
  world: World,
  state: Pick<
    GameState,
    "leaks" | "closedRooms" | "kitchen" | "step" | "playFrom"
  >,
  config: Config,
): readonly LeakSpot[] =>
  Object.entries(state.leaks).flatMap(([id, wait]) => {
    const spot = wait >= 0 && spotWith(world, id, config)
    return spot && !isClosed(world, state, spot.room, config) ? [spot] : []
  })

/** Where the buckets stand ready: in front of the supply closet, if there is one. */
const readyAt = (world: World, i: number, config: Config): Place => {
  const closet = Object.values(world.rooms).find(({ furniture }) =>
    furniture.some(({ kind }) => kind === "washer"),
  )
  const door = closet?.doors.at(0)
  const { x, y } = door
    ? world.rooms[door.to.room].markers[door.to.marker]
    : world.desk
  const { buckets } = config.leaks
  return { x: x + (i - (buckets - 1) / 2) * config.unitsPerTile, y }
}

/** The state in which the roof begins to leak, where that is drawn. */
export const startLeaks = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { over, apartTiles, buckets, every } = config.leaks
  const all = leakSpots(world, config).filter(
    ({ room }) => !isClosed(world, state, room),
  )
  // As good as by chance
  const { dealt } = deal(all, all.length, seedRandom(state.step))
  const [hallway, lobby] = [hallwayOf(world), roomAt(world, world.desk)]
  const wanted: readonly (readonly [number, (spot: LeakSpot) => boolean])[] = [
    [over.hallway, ({ bed, room }) => !bed && room === hallway],
    [over.beds, ({ bed }) => bed !== undefined],
    [over.lobby, ({ bed, room }) => !bed && room === lobby],
  ]
  const chosen = wanted.flatMap(([count, isOne]) =>
    dealt.filter(isOne).reduce<readonly LeakSpot[]>((those, spot) => {
      const isApart = those.every(
        (other) => distance(other, spot) >= apartTiles * config.unitsPerTile,
      )
      return those.length < count && isApart ? [...those, spot] : those
    }, []),
  )
  return {
    ...state,
    leaks: Object.fromEntries(
      chosen.map(({ id }, i) => [id, 0 - i * stepsIn(every, config)]),
    ),
    buckets: Object.fromEntries(
      bucketIdsOf(config)
        .slice(0, buckets)
        .map((id, i) => [id, standingAt(readyAt(world, i, config), 0, config)]),
    ),
  }
}

/** Which way a puddle grows, in its own sizes: to the sides, and then back and forth. */
const GROWS = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

/** Where the puddles under a leak lie, the first one right under it. */
export const puddlesUnder = (
  { x, y }: Place,
  { mudPatch: { width, height }, leaks }: Config,
): readonly Rect[] =>
  GROWS.slice(0, leaks.mostPuddles).map(([right, down]) => ({
    ...{ x: x + (right - 1 / 2) * width, y: y + (down - 1 / 2) * height },
    ...{ width, height },
  }))

/** The mud and water on the floors with a bit more of it under a leak, if there is room. */
const withPuddle = (
  world: World,
  { mud, step }: Pick<GameState, "mud" | "step">,
  spot: LeakSpot,
  config: Config,
): GameState["mud"] => {
  const { id, room } = spot
  const free = puddlesUnder(spot, config).find((each) => {
    const middle = middleOf(each)
    return (
      findRoom(world, middle) === room &&
      !isStuck(middle, world.rooms[room], config) &&
      !mud.some((there) => isOverlapping(there, each))
    )
  })
  return free
    ? withPatch(mud, { ...free, id: roofPuddleId(step, id), work: 0 })
    : mud
}

/** A guest whose bed the roof has leaked on, who minds it if they are there to see it. */
const dampened = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Guest => {
  const { room, plan, place, wetBed } = guest
  const isThere = room !== null && isInSuite(world, room, place)
  if (wetBed || plan !== "stay" || !isThere) return guest
  const isQuiet = isAsleep(guest) || isBusy(state, guest, config)
  return {
    ...{ ...guest, wetBed: true },
    ...(!isQuiet && {
      says: { line: "rainsOnMyBed", since: state.step } as const,
    }),
  }
}

/**
 * The state once enough has dripped on the bed of a room. One that nobody has needs clean
 * sheets. A guest's is to be made again, once nobody lies in it.
 */
const withBedSoaked = (
  world: World,
  state: GameState,
  room: string,
  bed: string,
  config: Config,
): GameState => {
  const { guests, fixtures } = state
  const own = guests.filter((guest) => guest.room === room)
  if (own.length > 0)
    return {
      ...state,
      guests: guests.map((guest) =>
        guest.room === room ? dampened(world, state, guest, config) : guest,
      ),
      fixtures: own.some(isInBed)
        ? fixtures
        : withBedUnmade(world, fixtures, room),
    }
  // It is no wetter than that, and one without sheets has none to soak.
  if (fixtures[bed].linen !== undefined) return state
  const soaked = { done: false, work: 0, linen: "used" } as const
  return { ...state, fixtures: { ...fixtures, [bed]: soaked } }
}

const spill = (
  world: World,
  state: GameState,
  spot: LeakSpot,
  config: Config,
): GameState =>
  spot.bed === undefined
    ? { ...state, mud: withPuddle(world, state, spot, config) }
    : withBedSoaked(world, state, spot.room, spot.bed, config)

/** The state after a step of one leak. */
const drip = (
  world: World,
  state: GameState,
  id: string,
  config: Config,
): GameState => {
  const { leaks, buckets } = state
  const spot = spotWith(world, id, config)
  if (!spot || isClosed(world, state, spot.room)) return state
  const wait = leaks[id]
  const under = wait < 0 ? undefined : bucketUnder(state, spot, config)
  const bucket = under === undefined ? undefined : buckets[under]
  if (under !== undefined && bucket && bucket.water < config.leaks.holds) {
    const fuller = { ...bucket, water: bucket.water + 1 }
    return { ...state, buckets: { ...buckets, [under]: fuller } }
  }
  const isSpilt = wait + 1 >= config.leaks.spillSteps
  const next = { ...state, leaks: { ...leaks, [id]: isSpilt ? 0 : wait + 1 } }
  return isSpilt ? spill(world, next, spot, config) : next
}

/** The buckets, with none left in a room that is closed. */
const outOfClosed = (
  world: World,
  state: GameState,
  config: Config,
): GameState["buckets"] => {
  const { buckets, closedRooms } = state
  if (closedRooms.length === 0) return buckets
  return shared(
    buckets,
    Object.fromEntries(
      Object.entries(buckets).map(([id, bucket], i) => {
        if (bucket.kind !== "floor") return [id, bucket]
        const room = findRoom(world, bucket)
        return room !== undefined && isClosed(world, state, room, config)
          ? [id, standingAt(readyAt(world, i, config), bucket.water, config)]
          : [id, bucket]
      }),
    ),
  )
}

/** The state at the end of a step, in which the roof may leak. */
export const stepLeaks = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { troubles, leaks, buckets } = state
  const isWet = Object.keys(leaks).length > 0
  const now = timeOf(state, config)
  // On another day there is nothing of it any more, nor yet if it leaks on that too.
  const from = troubles.due.find(({ id }) => id === "roof-leaks")?.at
  if (from === undefined || now < from)
    return isWet || Object.keys(buckets).length > 0
      ? { ...state, leaks: {}, buckets: {} }
      : state
  if (!isWet) return state
  if (now >= (rainOn(dayOf(from, config), config, state.weather)?.over ?? 0))
    return { ...state, leaks: {} }
  return Object.keys(leaks).reduce((now, id) => drip(world, now, id, config), {
    ...state,
    buckets: outOfClosed(world, state, config),
  })
}
