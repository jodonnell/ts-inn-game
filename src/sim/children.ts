import { offOf } from "./beds"
import type { Config } from "./config"
import { endingAt } from "./ending"
import { randomFrom } from "./random"
import type { GameState } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor, leadsThrough, roundThings, widerBy } from "./ways"
import {
  placeOf,
  roomAt,
  type InnDoor,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The children in the ending of the first day: see ending.ts. They are only a picture.
 * No rule knows of them, and where they are follows from the step, so that every window
 * shows the same. Some run round the lobby, and the rest down the hallway.
 */

/** How many spots they run between in the lobby, and in the hallway. */
const SPOTS = { lobby: 44, hallway: 160 }
/** What the chance in it comes from. */
const SEED = 77
/** How far they like to run straight on, in tiles, */
const LEG = { least: 2.5, most: 8 }
/** how much further on that takes them down the hallway, */
const ONWARDS = 2
/** and how much of it is its far end, and how much they run about in from there. */
const FAR_END = { turns: 0.16, about: 0.44 }
/** Corners are cut by so many tiles. */
const CUT = 0.3
/** One in so many stays in the lobby, but never the first. */
const STAYS = 3
/** People have so much room to their sides, and are gone round from so far away. */
const CLEAR = { aside: 0.85, ahead: 1.8, least: 0.5 }
/** They are on their way round over so many tiles, from behind to ahead of them. */
const SWERVES = [-0.8, -0.4, 0, 0.4, 0.8]
/** The door flies open as the first is so many tiles from being in the hallway. */
const FLINGS = 5
/** So many seconds later the picture follows them, */
const FOLLOWS = 1.1
/** from so many tiles behind the first of them. */
const BEHIND = 5
/** and no further than here, as a share of the hallway. */
const END = 0.12

/** A child's way through the inn: its corners, and when they come in. */
type Way = Readonly<{
  corners: readonly Place[]
  /** How long it is up to each corner, in tiles. */
  lengths: readonly number[]
  /** In seconds from when the door opens. */
  comesAt: number
}>

type Ways = Readonly<{
  ways: readonly Way[]
  /** The floors they run on. */
  floors: readonly Rect[]
  /** Whether somebody can stand there. */
  isFree: (place: Place) => boolean
  /** The hallway, and where and after how many tiles the first of them is in it. */
  hallway: Readonly<{ floor: Rect; from: Place; far: number }> | null
}>

/** A child as they run: where, which way, and how far they have come, in tiles. */
export type Child = Readonly<{
  place: Place
  /** Which way they run: so far round from south to east, in radians. */
  heading: number
  ran: number
  /** How fast they are now, in tiles a second. */
  pace: number
}>

type When = Pick<GameState, "step" | "playFrom" | "players" | "visit">

// Unlike Math.hypot, Math.sqrt gives the same result in every browser.
const between = (from: Place, to: Place) =>
  Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2)

/** After how many seconds the first of them is as fast as they get. */
const fastestAfter = ({ children: { speed, faster, most } }: Config) =>
  (most - speed) / faster

/** How far the first of them has run after so many seconds: faster and faster. */
const runAfter = (seconds: number, config: Config) => {
  const { speed, faster, most } = config.children
  const until = Math.min(seconds, fastestAfter(config))
  return speed * until + (faster * until ** 2) / 2 + most * (seconds - until)
}

/** After how many seconds the first of them has run so far. */
const ranAfter = (tiles: number, config: Config) => {
  const { speed, faster, most } = config.children
  const fastest = fastestAfter(config)
  const beyond = tiles - runAfter(fastest, config)
  return beyond > 0
    ? fastest + beyond / most
    : (Math.sqrt(speed ** 2 + 2 * faster * tiles) - speed) / faster
}

const mixed = (from: Place, to: Place, share: number): Place => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

const isIn = ({ x, y }: Place, area: Rect) =>
  x > area.x &&
  x < area.x + area.width &&
  y > area.y &&
  y < area.y + area.height

/** How long a way is up to each of its corners, in tiles. */
const lengthsOf = (corners: readonly Place[], { unitsPerTile }: Config) =>
  corners.reduce<number[]>(
    (sums, corner, at) => [
      ...sums,
      at === 0
        ? 0
        : sums[at - 1] + between(corners[at - 1], corner) / unitsPerTile,
    ],
    [],
  )

/** The door from the lobby to the hallway, if there is one. */
export const hallwayDoorOf = (world: World): InnDoor | undefined =>
  world.rooms[roomAt(world, world.desk)].doors.find(({ to }) =>
    world.rooms[to.room].floors.some(({ kind }) => kind === "hallway"),
  )

/** All their ways. There are none without a front door. */
const waysIn = (world: World, config: Config): Ways => {
  const lobby = roomAt(world, world.desk)
  const chance = randomFrom(SEED)
  const thingsIn = (room: string): readonly Rect[] => {
    const { walls, furniture, fixtures } = world.rooms[room]
    return [...walls, ...furniture, ...fixtures].map((thing) =>
      widerBy(offOf(config), thing),
    )
  }
  const groundOf = (room: string, count: number) => {
    const things = thingsIn(room)
    const [floor] = world.rooms[room].floors
    const isFree = (spot: Place) => !things.some((thing) => isIn(spot, thing))
    const spots: Place[] = []
    for (
      let tries = 0;
      spots.length < count && tries < 50 * count;
      tries += 1
    ) {
      const spot = {
        x: Math.round(floor.x + chance() * floor.width),
        y: Math.round(floor.y + chance() * floor.height),
      }
      if (isFree(spot)) spots.push(spot)
    }
    const isClear = (from: Place, to: Place) =>
      !things.some((thing) => leadsThrough(from, to, thing))
    return { floor, isFree, isClear, spots, visits: new Map<Place, number>() }
  }
  type Ground = ReturnType<typeof groundOf>

  const inLobby = groundOf(lobby, SPOTS.lobby)
  const door = hallwayDoorOf(world)
  const inHallway = door && groundOf(door.to.room, SPOTS.hallway)
  const isFree = (place: Place) =>
    [inLobby, inHallway].some(
      (ground) => ground && isIn(place, ground.floor) && ground.isFree(place),
    )

  const floors = [inLobby, inHallway].flatMap((each) => each?.floor ?? [])

  const front = frontDoorOf(world)
  const inside = insideFrontDoor(world)
  if (!front || !inside) return { ways: [], floors, isFree, hallway: null }
  const { unitsPerTile, stepsPerSecond, ending, children } = config

  /** One of these spots, rather one that few have been to, so that they are everywhere. */
  const pick = (from: readonly Place[], { visits }: Ground) => {
    const visitsOf = (spot: Place) => visits.get(spot) ?? 0
    const [one, other] = [chance(), chance()].map(
      (share) => from[Math.floor(share * from.length)],
    )
    const next: Place | undefined =
      visitsOf(other) < visitsOf(one) ? other : one
    if (next) visits.set(next, visitsOf(next) + 1)
    return next
  }
  /** Where to run on to from the last of these corners. */
  const nextIn = (
    ground: Ground,
    corners: readonly Place[],
    fits: (from: Place, to: Place) => boolean = () => true,
  ) => {
    const here = corners[corners.length - 1]
    const seen = ground.spots.filter(
      (spot) =>
        !corners.slice(-3).includes(spot) &&
        ground.isClear(here, spot) &&
        fits(here, spot),
    )
    const fit = seen.filter((spot) => {
      const far = between(here, spot) / unitsPerTile
      return far >= LEG.least && far <= LEG.most
    })
    // Back the way they came, if there is no other
    return (
      pick(fit.length > 0 ? fit : seen, ground) ?? corners[corners.length - 2]
    )
  }

  /** The way through the lobby to the door of the hallway, and through that. */
  const throughTo = ({ to }: InnDoor, isFirst: boolean): Place[] => {
    const beyond = placeOf(world.rooms, to)
    const back = world.rooms[to.room].doors.find(
      (each) => each.to.room === lobby,
    )!
    const before = placeOf(world.rooms, back.to)
    const aside = isFirst ? 0 : (chance() - 0.5) * 0.35 * back.height
    const ends = [before, beyond].map(({ x, y }) => ({ x, y: y + aside }))
    // Round a spot of their own if there is one, so that they don't run in file
    const own = inLobby.spots.filter(
      (spot) =>
        inLobby.isClear(inside, spot) &&
        inLobby.isClear(spot, ends[0]) &&
        between(inside, spot) + between(spot, ends[0]) <
          1.25 * between(inside, ends[0]),
    )
    const via = isFirst ? undefined : pick(own, inLobby)
    if (via) return [via, ...ends]
    const round: Place[] = []
    for (let at: Place = inside; ; at = round[round.length - 1]) {
      const next = roundThings(world, lobby, at, ends[0], config)
      if (next === ends[0] || round.includes(next)) break
      round.push(next)
    }
    return [...round, ...ends]
  }

  const longest = runAfter(ending.steps.children / stepsPerSecond, config) + 1
  const ways = Array.from({ length: children.count }, (_, i): Way => {
    const runsOn = door && inHallway && i % STAYS !== 1
    const aside = (chance() - 0.5) * 0.4 * front.width
    const corners: Place[] = [
      { x: inside.x + aside, y: front.y - unitsPerTile },
      { x: inside.x + aside, y: inside.y },
      ...(runsOn ? throughTo(door, i === 0) : []),
    ]
    const longOf = () => lengthsOf(corners, config)[corners.length - 1]
    while (longOf() < longest) {
      if (!runsOn) {
        corners.push(nextIn(inLobby, corners))
        continue
      }
      const { x, width } = inHallway.floor
      const [end, about] = [FAR_END.turns, FAR_END.about].map(
        (share) => x + share * width,
      )
      const hasTurned = corners.some((corner) => corner.x < end)
      corners.push(
        nextIn(inHallway, corners, (from, to) =>
          hasTurned ? to.x < about : to.x < from.x - ONWARDS * unitsPerTile,
        ),
      )
    }
    return {
      corners,
      lengths: lengthsOf(corners, config),
      comesAt: (i * children.apart) / stepsPerSecond,
    }
  })
  if (!door || !inHallway) return { ways, floors, isFree, hallway: null }
  const [first] = ways
  const past = first.corners.findIndex(({ x, y }) =>
    isIn({ x, y }, inHallway.floor),
  )
  const far = first.lengths[past]
  const hallway = { floor: inHallway.floor, from: first.corners[past], far }
  return { ways, floors, isFree, hallway }
}

const known = new WeakMap<World, Readonly<{ config: Config; ways: Ways }>>()
/** Their ways, which are worked out once. */
const waysOf = (world: World, config: Config): Ways => {
  const before = known.get(world)
  if (before?.config === config) return before.ways
  const ways = waysIn(world, config)
  known.set(world, { config, ways })
  return ways
}

/** How many seconds after the first of them the door to the hallway flies open. */
export const hallwayFlungAt = (world: World, config: Config): number => {
  const { hallway } = waysOf(world, config)
  return hallway ? ranAfter(hallway.far - FLINGS, config) : Infinity
}

/** How many seconds after they come in the first of them runs past this place. */
export const passesAt = (world: World, { x }: Place, config: Config) => {
  const { hallway } = waysOf(world, config)
  if (!hallway) return Infinity
  const { unitsPerTile } = config
  const along = (hallway.from.x - x) / unitsPerTile
  return ranAfter(hallway.far + Math.max(0, along), config)
}

/**
 * How far down the hallway the picture has followed them after so many seconds, or null
 * until it does: once they are through its door.
 */
export const followedAt = (
  world: World,
  seconds: number,
  config: Config,
): Place | null => {
  const { hallway } = waysOf(world, config)
  if (!hallway || seconds < hallwayFlungAt(world, config) + FOLLOWS) return null
  const { floor, from: first, far } = hallway
  const gone = runAfter(seconds, config) - far - BEHIND
  const from = Math.min(
    first.x - gone * config.unitsPerTile,
    floor.x + floor.width - 1,
  )
  const end = floor.x + END * floor.width
  return { x: Math.max(end, from), y: floor.y + floor.height / 2 }
}

/** So far along a way, and from which corner to which that is. */
const placeOn = ({ corners, lengths }: Way, far: number) => {
  const next = lengths.findIndex((length) => length > far)
  const to = next === -1 ? corners.length - 1 : Math.max(1, next)
  const share = (far - lengths[to - 1]) / (lengths[to] - lengths[to - 1])
  const [from, end] = [corners[to - 1], corners[to]]
  const place = mixed(from, end, Math.min(1, Math.max(0, share)))
  return { place, from, to: end }
}

/** Which way somebody is gone round who is near a straight way, and how far aside. */
const roundPerson = (
  place: Place,
  { from, to }: Readonly<{ from: Place; to: Place }>,
  person: Place,
  { isFree }: Ways,
  { unitsPerTile }: Config,
): Place => {
  const long = between(from, to)
  if (long === 0) return place
  const [east, south] = [(to.x - from.x) / long, (to.y - from.y) / long]
  const [x, y] = [place.x - person.x, place.y - person.y]
  const ahead = (x * east + y * south) / unitsPerTile / CLEAR.ahead
  if (Math.abs(ahead) >= 1) return place
  const aside = (y * east - x * south) / unitsPerTile
  const wanted = CLEAR.aside * Math.sqrt(1 - ahead ** 2)
  if (Math.abs(aside) >= wanted) return place
  const to90 = (tiles: number) => ({
    x: -south * tiles * unitsPerTile,
    y: east * tiles * unitsPerTile,
  })
  // Always by one side of them, and by the other if there is no room
  const side = aside < 0 ? -1 : 1
  const beside = to90(side * CLEAR.aside)
  const hasRoom = isFree({ x: person.x + beside.x, y: person.y + beside.y })
  const by = to90((hasRoom ? side : -side) * wanted - aside)
  return { x: place.x + by.x, y: place.y + by.y }
}

/** Right beside somebody, for who changes over from one side of them to the other. */
const offPerson = (
  place: Place,
  person: Place,
  { unitsPerTile }: Config,
): Place => {
  const least = CLEAR.least * unitsPerTile
  const far = between(person, place)
  return far >= least || far === 0 ? place : mixed(person, place, least / far)
}

/**
 * Who of them is there `alpha` steps after a state, round everybody who is in it: nobody
 * but in their part of the ending.
 */
export const childrenAt = (
  world: World,
  state: When & Pick<GameState, "guests">,
  alpha: number,
  config: Config,
): readonly Child[] => {
  const now = endingAt(state, alpha, config)
  if (now?.part !== "children") return []
  const all = waysOf(world, config)
  const people = [...state.players, ...state.guests]
    .map(({ place }) => place)
    .filter((place) => all.floors.some((floor) => isIn(place, floor)))
  return all.ways.flatMap((way) => {
    if (now.seconds < way.comesAt) return []
    const ran = runAfter(now.seconds, config) - runAfter(way.comesAt, config)
    const [behind, ahead] = [-CUT, CUT].map(
      (by) => placeOn(way, Math.max(0, ran + by)).place,
    )
    // Past a corner they may go round by the other side: they change over bit by bit.
    const asides = SWERVES.map((by) => {
      const at = placeOn(way, Math.max(0, ran + by))
      const round = people.reduce(
        (place, person) => roundPerson(place, at, person, all, config),
        at.place,
      )
      return { x: round.x - at.place.x, y: round.y - at.place.y }
    })
    const place = asides.reduce(
      (sum, { x, y }) => ({
        x: sum.x + x / SWERVES.length,
        y: sum.y + y / SWERVES.length,
      }),
      mixed(behind, ahead, 0.5),
    )
    return [
      {
        place: people.reduce(
          (at, person) => offPerson(at, person, config),
          place,
        ),
        heading: Math.atan2(ahead.x - behind.x, ahead.y - behind.y),
        ran,
        pace: Math.min(
          config.children.most,
          config.children.speed + config.children.faster * now.seconds,
        ),
      },
    ]
  })
}

/** Whether somebody can stand at a place of the lobby or the hallway. */
export const isFreeOf = (world: World, place: Place, config: Config) =>
  waysOf(world, config).isFree(place)
