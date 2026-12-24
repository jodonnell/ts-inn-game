import { bedOf, offOf, wayToBed } from "./beds"
import { isNight } from "./bedtime"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { passageTowards } from "./doors"
import type { GameState } from "./state"
import { deal, seedRandom } from "./random"
import { lineSteps } from "./talking"
import { VISITOR } from "./visitor"
import { insideFrontDoor, roundThings, widerBy } from "./ways"
import {
  findRoom,
  middleOf,
  roomAt,
  type Furniture,
  type Litter,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The morning after the ending of the first day: the children of whoever had reserved
 * the master bedroom sleep all over the inn, until they all leave together. Like that
 * night they are only a picture: no rule knows of them, and all of it follows from the
 * step, in any game in which somebody had the key of that room. What they do to the inn
 * is in stepMorning.ts.
 */

/** What a child sleeps on. */
export type SleepsOn =
  | "floor"
  /** On it as well, but with a table over them. */
  | "under"
  /** On top of the others on the floor. */
  | "heap"
  | "desk"
  | "settee"
  | "armchair"
  | "cart"
  | "games"
  /** The bed of who brought them, across their feet. */
  | "bed"
  /** The chair of a writing desk. */
  | "chair"

/** How a child sleeps. */
export type Sleeps =
  /** On their back or their front. Their feet are where they are headed. */
  | "onBack"
  | "onFront"
  /** Leaning back, or over what is before them. */
  | "sits"
  | "slumps"
  /** With their head down and their feet up. */
  | "hangs"
  | "stands"

export type Sleeper = Readonly<{
  place: Place
  /** So far round from south to east, in radians. */
  heading: number
  on: SleepsOn
  sleeps: Sleeps
}>

/** A child as they are in the morning. */
export type ChildLeft = Sleeper &
  Readonly<{
    /** Which of them it is, as long as they are there. */
    which: number
    /** How far they have got up: 0 while they sleep, and 1 on their feet. */
    up: number
    /** How far they have walked, in tiles, and how fast they do: 0 while they stand. */
    ran: number
    pace: number
  }>

const [SOUTH, EAST, NORTH, WEST] = [0, 0.5, 1, 1.5].map(
  (turn) => turn * Math.PI,
)

/** How much room those who lie in a star need around their middle, in tiles, */
const STAR = 1.2
/** and how far from it each of them is. */
const STAR_OUT = 0.78
/** Who sleeps by a wall is this far from doors and furniture, and from others. */
const OFF_DOORS = 0.8
const APART = 0.6
/** How many sleep by the wall of the hallway. The last of them stands. */
const BY_WALL = 3
/** Nobody treads on who lies on the floor: they roll so far away, in tiles. */
const ROLLS = 0.62
/** So many lie on the floor of the master bedroom, and of its bathroom, */
const PACKED = { bedroom: 18, bathroom: 2 }
/** this far from each other, from its doors, and from the way out of the bed, in tiles. */
const PACKED_OFF = { others: 1, doors: 0.8, way: 0.7 }
/** Spots are looked for so far apart, in tiles. */
const GRID = 0.25

/** What they have left lying there: so much mud in each room, and these things. */
const MUD = { lobby: 3, hallway: 1 }
const DROPPED = [
  ...(["pillow", "crisps", "sock"] as const),
] as const satisfies readonly Litter["kind"][]
/** It is so far from doors and furniture, and from more of it, in tiles. */
const MESS = { clear: 0.7, apart: 1.4 }

/** What the ids of their mud end in. */
export const KIDS = "-kids"

/** How fast who brought them walks, and they do, in tiles a second. */
const PACE = { leads: 3, follows: 4 }
/** It takes so many seconds to get up, and each wakes a little after another. */
const GETS_UP = 0.7
const WAKES_APART = 0.06
/** So many seconds after who brought them, and one after another, they are at the door. */
const FILE = { first: 0.6, apart: 0.16 }
/** So many seconds before and after them a door is open. */
const DOOR = 0.3

/** So many steps apart they snore, for as long as no music does it for them, */
export const SNORES_EVERY = 64
/** and so long it takes them, as in assets/sfx/snore.wav. */
export const SNORE_SECONDS = 2.3

// Unlike Math.hypot, Math.sqrt gives the same result in every browser.
const between = (from: Place, to: Place) =>
  Math.sqrt((to.x - from.x) ** 2 + (to.y - from.y) ** 2)

const mixed = (from: Place, to: Place, share: number): Place => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
})

/** How far a place is from an area, in units. */
const offArea = ({ x, y }: Place, area: Rect) =>
  between(
    { x: 0, y: 0 },
    {
      x: Math.max(area.x - x, 0, x - area.x - area.width),
      y: Math.max(area.y - y, 0, y - area.y - area.height),
    },
  )

const isIn = (place: Place, area: Rect) => offArea(place, area) === 0

/** The room that was reserved, and on which day, if any was. */
const reservedIn = ({ guestRooms }: World) => {
  const found = Object.entries(guestRooms).find(
    ([, { reservedOn }]) => reservedOn !== undefined,
  )
  return found && { room: found[0], day: found[1].reservedOn! }
}

/** Where somebody can stand in a room. */
const groundOf = (world: World, room: string, config: Config) => {
  const { walls, furniture, fixtures, floors, doors } = world.rooms[room]
  const things = [...furniture, ...fixtures]
  const solid = [...walls, ...things].map((thing) =>
    widerBy(offOf(config) - 1, thing),
  )
  const isFree = (place: Place) =>
    floors.some((floor) => isIn(place, floor)) &&
    !solid.some((thing) => isIn(place, thing))
  /** How far it is to the nearest door or piece of furniture, in tiles. */
  const clearOf = (place: Place) =>
    Math.min(...[...things, ...doors].map((each) => offArea(place, each))) /
    config.unitsPerTile
  return { floor: floors[0], isFree, clearOf }
}

/** The spots of an area, in rows. */
const spotsIn = (
  { x, y, width, height }: Rect,
  { unitsPerTile }: Config,
): Place[] => {
  const every = GRID * unitsPerTile
  const [across, down] = [width, height].map((size) => Math.floor(size / every))
  return Array.from({ length: (across + 1) * (down + 1) }, (_, i) => ({
    x: Math.round(x + (i % (across + 1)) * every),
    y: Math.round(y + Math.floor(i / (across + 1)) * every),
  }))
}

/** The one of these of which this is the least. */
const leastOf = <T>(all: readonly T[], sizeOf: (one: T) => number) =>
  all.reduce<T | undefined>(
    (best, one) =>
      best === undefined || sizeOf(one) < sizeOf(best) ? one : best,
    undefined,
  )

/** Who sleeps round who brought them, but not in the way that those go to the door. */
const inMasterBedroom = (
  world: World,
  room: string,
  way: readonly Place[],
  config: Config,
): readonly Sleeper[] => {
  const tile = config.unitsPerTile
  const { bathroom } = world.guestRooms[room]
  const steps = way.slice(1).flatMap((to, i) => {
    const count = Math.ceil(between(way[i], to) / (GRID * tile))
    return Array.from({ length: count + 1 }, (_, at) =>
      mixed(way[i], to, count === 0 ? 0 : at / count),
    )
  })
  const packed = (place: string, count: number, seed: number) => {
    const { floor, isFree } = groundOf(world, place, config)
    const { doors } = world.rooms[place]
    const spots = spotsIn(floor, config).filter(
      (spot) =>
        isFree(spot) &&
        doors.every((door) => offArea(spot, door) >= PACKED_OFF.doors * tile) &&
        steps.every((step) => between(step, spot) >= PACKED_OFF.way * tile),
    )
    const { dealt } = deal(spots, spots.length, seedRandom(seed))
    return dealt
      .reduce<Place[]>(
        (taken, spot) =>
          taken.length < count &&
          taken.every((each) => between(each, spot) >= PACKED_OFF.others * tile)
            ? [...taken, spot]
            : taken,
        [],
      )
      .map((spot, i): Sleeper => ({
        // Every which way
        ...{ place: spot, heading: (i * 2.4) % (2 * Math.PI), on: "floor" },
        sleeps: i % 5 === 4 ? "sits" : i % 2 === 0 ? "onBack" : "onFront",
      }))
  }
  const onFloor = packed(room, PACKED.bedroom, 7)
  // Over those of them who lie flat
  const onTop = onFloor
    .filter(({ sleeps }) => sleeps !== "sits")
    .slice(0, 1)
    .map(({ place, heading }): Sleeper => ({
      ...{ place, heading: heading + 0.4 * Math.PI, on: "heap" },
      sleeps: "onFront",
    }))
  const bed = bedOf(world, room)
  const onBed: Sleeper[] = bed
    ? [0.62, 0.88].map((share, i) => ({
        place: {
          x: Math.round(bed.x + bed.width / 2),
          y: Math.round(bed.y + share * bed.height),
        },
        ...{ heading: i === 0 ? EAST : WEST, on: "bed" },
        sleeps: i === 0 ? "onFront" : "onBack",
      }))
    : []
  const atDesk = world.rooms[room].furniture
    .filter(({ kind }) => kind === "desk-chair")
    .map((chair): Sleeper => ({
      // Over the desk
      ...{ place: middleOf(chair), heading: WEST, on: "chair" },
      sleeps: "slumps",
    }))
  return [
    ...[...onFloor, ...onTop, ...onBed, ...atDesk],
    ...(bathroom === undefined ? [] : packed(bathroom, PACKED.bathroom, 8)),
  ]
}

/** Where all of them sleep: worked out from what stands in the inn. */
const sleepersIn = (
  world: World,
  /** How who brought them goes to the desk. */
  wayOfLeader: readonly Place[],
  config: Config,
): readonly Sleeper[] => {
  const { rooms, desk, counter, guestRooms, playerStarts } = world
  const tile = config.unitsPerTile
  const lobby = roomAt(world, desk)
  const { furniture, scenery } = rooms[lobby]
  const inLobby = groundOf(world, lobby, config)
  const all = (kind: Furniture["kind"]) =>
    furniture.filter((each) => each.kind === kind)

  const onDesk = all("desk").map((each): Sleeper => {
    // Between the things on it, where there is most room
    const ends = [
      each.x,
      ...scenery.onTop
        .filter((thing) => isIn(thing, each))
        .map(({ x }) => x)
        .toSorted((one, other) => one - other),
      each.x + each.width,
    ]
    const gaps = ends
      .slice(1)
      .map((end, i) => ({ x: (ends[i] + end) / 2, wide: end - ends[i] }))
    const { x } = leastOf(gaps, ({ wide }) => -wide)!
    return {
      ...{ place: { x, y: middleOf(each).y }, heading: EAST },
      ...{ on: "desk", sleeps: "onBack" },
    }
  })
  const onSettee = all("settee").map((each): Sleeper => ({
    ...{ place: middleOf(each), heading: EAST },
    ...{ on: "settee", sleeps: "onFront" },
  }))
  const onChairs = all("armchair").map((each, i): Sleeper => ({
    ...{ place: middleOf(each), heading: EAST, on: "armchair" },
    sleeps: i % 2 === 0 ? "sits" : "hangs",
  }))
  const onCart = all("cart").map((each): Sleeper => ({
    ...{ place: middleOf(each), heading: EAST, on: "cart", sleeps: "sits" },
  }))
  const atGames = world.seats
    .filter(({ kind }) => kind === "games")
    .slice(0, 1)
    .map(({ down, facing }): Sleeper => ({
      ...{ place: down, heading: facing === "north" ? NORTH : SOUTH },
      ...{ on: "games", sleeps: "slumps" },
    }))
  /** With their head out from under it. */
  const underTable = all("table").map((each): Sleeper => ({
    place: { x: each.x + 0.3 * tile, y: middleOf(each).y },
    ...{ heading: EAST, on: "under", sleeps: "onBack" },
  }))

  const rug = scenery.rugs.find(({ kind }) => kind === "rug")
  const middle =
    rug &&
    leastOf(
      spotsIn(inLobby.floor, config).filter(
        (spot) =>
          inLobby.isFree(spot) &&
          inLobby.clearOf(spot) >= STAR &&
          Math.min(
            spot.y - inLobby.floor.y,
            inLobby.floor.y + inLobby.floor.height - spot.y,
          ) >=
            STAR * tile,
      ),
      (spot) => between(spot, middleOf(rug)),
    )
  const inStar = !middle
    ? []
    : [
        ...[0.25, 0.75, 1.25, 1.75].map((turn, i): Sleeper => {
          const heading = turn * Math.PI
          const out = STAR_OUT * tile
          return {
            place: {
              x: middle.x + Math.round(out * Math.sin(heading)),
              y: middle.y + Math.round(out * Math.cos(heading)),
            },
            ...{ heading, on: "floor" as const },
            sleeps: i % 3 === 0 ? "onFront" : "onBack",
          }
        }),
        {
          ...{ place: middle, heading: 1.9 * Math.PI, on: "heap" as const },
          sleeps: "onFront" as const,
        },
      ]

  /** Along the wall at the back of a room, or on its left. */
  const byWall = (room: string, side: "back" | "left") => {
    const ground = groundOf(world, room, config)
    const { x, y } = ground.floor
    const off = offOf(config) + 0.05 * tile
    return spotsIn(ground.floor, config)
      .map((spot) =>
        side === "back" ? { ...spot, y: y + off } : { ...spot, x: x + off },
      )
      .filter(
        (spot) => ground.isFree(spot) && ground.clearOf(spot) >= OFF_DOORS,
      )
  }
  const [leaning] = byWall(lobby, "left").toSorted(
    (one, other) => inLobby.clearOf(other) - inLobby.clearOf(one),
  )
  const standing: Sleeper[] = leaning
    ? [{ place: leaning, heading: EAST, on: "floor", sleeps: "stands" }]
    : []

  const { room: master } = reservedIn(world)!
  const before = guestRooms[master].hallwayEntrance
  const hallway = roomAt(world, before)
  const inHallway = groundOf(world, hallway, config)
  const way = passageTowards(world, hallway, lobby)?.at ?? before
  const spots = byWall(hallway, "back").toSorted(
    (one, other) => between(one, way) - between(other, way),
  )
  const alongHallway = spots
    .reduce<Place[]>(
      (taken, spot) =>
        taken.length < BY_WALL &&
        taken.every((each) => between(each, spot) >= APART * tile)
          ? [...taken, spot]
          : taken,
      [],
    )
    .map((place, i): Sleeper => ({
      ...{ place, heading: SOUTH, on: "floor" },
      sleeps: i === BY_WALL - 1 ? "stands" : "sits",
    }))
  /** Right across the hallway, past the door of the master bedroom */
  const across: Sleeper = {
    place: {
      x: before.x - 3 * tile,
      y: Math.round(inHallway.floor.y + inHallway.floor.height / 2),
    },
    ...{ heading: SOUTH, on: "floor", sleeps: "onFront" },
  }

  const own = roomAt(world, playerStarts[0])
  const inOwn = groundOf(world, own, config)
  const ownRug = rooms[own].scenery.rugs[0]
  const taken = Object.values(rooms[own].markers)
  const byBed =
    ownRug &&
    leastOf(
      spotsIn(ownRug, config).filter(
        (spot) =>
          inOwn.isFree(spot) &&
          inOwn.clearOf(spot) >= 0.5 &&
          taken.every((each) => between(each, spot) >= OFF_DOORS * tile),
      ),
      (spot) => between(spot, middleOf(ownRug)),
    )
  const besidePlayers: Sleeper[] = byBed
    ? [{ place: byBed, heading: WEST, on: "floor", sleeps: "onBack" }]
    : []

  return [
    ...(counter ? onDesk : []),
    ...[...onSettee, ...onChairs, ...onCart, ...atGames, ...underTable],
    ...[...inStar, ...standing, ...alongHallway, across, ...besidePlayers],
    ...inMasterBedroom(world, master, wayOfLeader, config),
  ]
}

/** What the children did to the floors. */
export type Mess = Readonly<{
  /** The middle of each patch of mud. */
  mud: readonly Place[]
  /** Where the middle of each thing out of their room is, by its id. */
  things: readonly Readonly<{ id: string; at: Place }>[]
}>

/** Where there is mess, as good as by chance, but the same in every game. */
const messIn = (world: World, room: string, config: Config): Mess => {
  const lobby = roomAt(world, world.desk)
  const hallway = roomAt(world, world.guestRooms[room].hallwayEntrance)
  const { unitsPerTile } = config
  const spread = (place: string, count: number, seed: number) => {
    const ground = groundOf(world, place, config)
    const spots = spotsIn(ground.floor, config).filter(
      (spot) => ground.isFree(spot) && ground.clearOf(spot) >= MESS.clear,
    )
    const { dealt } = deal(spots, spots.length, seedRandom(seed))
    return dealt.reduce<Place[]>(
      (taken, spot) =>
        taken.length < count &&
        taken.every((each) => between(each, spot) >= MESS.apart * unitsPerTile)
          ? [...taken, spot]
          : taken,
      [],
    )
  }
  const inLobby = spread(lobby, MUD.lobby + DROPPED.length, 5)
  const things = DROPPED.flatMap((kind, i) => {
    const thing = world.rooms[room].litter.find((each) => each.kind === kind)
    const at = inLobby[MUD.lobby + i]
    return thing && at ? [{ id: thing.id, at }] : []
  })
  return {
    mud: [...inLobby.slice(0, MUD.lobby), ...spread(hallway, MUD.hallway, 6)],
    things,
  }
}

/** A way through the inn: its corners, how long it is up to each, and its doors. */
type Way = Readonly<{
  corners: readonly Place[]
  /** In tiles. */
  lengths: readonly number[]
  doors: readonly Readonly<{ id: string; from: number; until: number }>[]
}>

const wayBetween = (
  world: World,
  from: Place,
  to: Place,
  config: Config,
): Way => {
  const corners = [from]
  const lengths = [0]
  const doors: Way["doors"][number][] = []
  const go = (next: Place) => {
    const last = corners.length - 1
    const far = between(corners[last], next) / config.unitsPerTile
    if (far === 0) return
    corners.push(next)
    lengths.push(lengths[last] + far)
  }
  const walkTo = (end: Place) => {
    for (;;) {
      const here = corners[corners.length - 1]
      const next = roundThings(world, roomAt(world, here), here, end, config)
      go(next)
      if (next.x === end.x && next.y === end.y) return
    }
  }
  const target = roomAt(world, to)
  for (;;) {
    const room = roomAt(world, corners[corners.length - 1])
    const passage =
      room === target ? undefined : passageTowards(world, room, target)
    if (!passage) break
    walkTo(passage.at)
    const start = lengths[lengths.length - 1]
    go(passage.beyond)
    const beyond = roomAt(world, passage.beyond)
    const { id } = world.rooms[room].doors.find(
      (door) => door.to.room === beyond,
    )!
    doors.push({ id, from: start, until: lengths[lengths.length - 1] })
  }
  walkTo(to)
  return { corners, lengths, doors }
}

const longOf = ({ lengths }: Way) => lengths[lengths.length - 1]

/** Somebody who walks a way from a moment on, in seconds from when they come out. */
type Walk = Readonly<{ way: Way; from: number; pace: number }>

type Plan = Readonly<{
  mess: Mess
  sleepers: readonly Sleeper[]
  /** For each of them, when they wake, where they then stand, and how they leave. */
  leaves: readonly (Walk & Readonly<{ wakes: number }>)[]
  /** Where who brought them lies until they come out, if there is a bed. */
  bed: Place | null
  comes: Walk
  goes: Walk
  /** When the one who brought them speaks, and when all are gone, in seconds. */
  speaks: number
  over: number
  /** When the front door shuts behind the last of them. */
  shuts: number
  /** Which door is open from when until when. */
  doors: readonly Readonly<{ id: string; from: number; until: number }>[]
}>

const SAYS = "sleptWell" satisfies LineId

const planOf = (world: World, config: Config): Plan | null => {
  const reserved = reservedIn(world)
  const { wayOut, counter } = world
  const inside = insideFrontDoor(world)
  if (!reserved || !wayOut || !counter || !inside) return null
  const { behind } = counter
  // At the end of the desk, clear of the guests, who wait in a row from the bell
  const atDesk = { x: behind.x + behind.width, y: world.desk.y }
  const { interiorEntrance } = world.guestRooms[reserved.room]
  const inBed = wayToBed(world, {}, reserved.room, interiorEntrance, config)
  const comes = {
    way: wayBetween(world, inBed?.beside ?? interiorEntrance, atDesk, config),
    ...{ from: 0, pace: PACE.leads },
  }
  const sleepers = sleepersIn(world, comes.way.corners, config)
  const speaks = longOf(comes.way) / PACE.leads
  const told = speaks + lineSteps(SAYS, config) / config.stepsPerSecond
  const goes = {
    way: wayBetween(world, atDesk, wayOut, config),
    ...{ from: told, pace: PACE.leads },
  }
  /** How long a way is up to the front door. */
  const upToDoor = ({ doors }: Way) => doors[doors.length - 1].until

  const asleep = sleepers.map(({ place }, i) => {
    const ground = groundOf(world, roomAt(world, place), config)
    const around = {
      ...{ x: place.x - 2 * config.unitsPerTile, width: 0, height: 0 },
      y: place.y - 2 * config.unitsPerTile,
    }
    const size = 4 * config.unitsPerTile
    const stands = ground.isFree(place)
      ? place
      : (leastOf(
          spotsIn({ ...around, width: size, height: size }, config).filter(
            ground.isFree,
          ),
          (spot) => between(spot, place),
        ) ?? place)
    const way = wayBetween(world, stands, wayOut, config)
    return { i, way, wakes: told + i * WAKES_APART }
  })
  let atDoor = told + upToDoor(goes.way) / PACE.leads + FILE.first
  const leaves = asleep
    .toSorted((one, other) => upToDoor(one.way) - upToDoor(other.way))
    .map(({ i, way, wakes }) => {
      const takes = upToDoor(way) / PACE.follows
      atDoor = Math.max(atDoor, wakes + GETS_UP + takes)
      const from = atDoor - takes
      atDoor += FILE.apart
      return { i, way, wakes, from, pace: PACE.follows }
    })
    .toSorted((one, other) => one.i - other.i)

  const walks: readonly Walk[] = [comes, goes, ...leaves]
  const opened = walks.flatMap(({ way, from, pace }) =>
    way.doors.map((door) => ({
      id: door.id,
      from: from + door.from / pace - DOOR,
      until: from + door.until / pace + DOOR,
    })),
  )
  const ids = [...new Set(opened.map(({ id }) => id))]
  const doors = ids.map((id) => {
    const those = opened.filter((each) => each.id === id)
    return {
      id,
      from: Math.max(0, Math.min(...those.map(({ from }) => from))),
      until: Math.max(...those.map(({ until }) => until)),
    }
  })
  const frontDoor = goes.way.doors[goes.way.doors.length - 1].id
  const shuts = doors.find(({ id }) => id === frontDoor)!.until
  const over = Math.max(
    ...[goes, ...leaves].map(
      ({ way, from, pace }) => from + longOf(way) / pace,
    ),
    ...doors.map(({ until }) => until),
  )
  const mess = messIn(world, reserved.room, config)
  const bed = inBed?.down ?? null
  return {
    ...{ mess, sleepers, leaves, bed, comes, goes },
    ...{ speaks, over, shuts, doors },
  }
}

const known = new WeakMap<
  World,
  Readonly<{ config: Config; plan: Plan | null }>
>()
/** What there is to it, which is worked out once. */
const plannedIn = (world: World, config: Config): Plan | null => {
  const before = known.get(world)
  if (before?.config === config) return before.plan
  const plan = planOf(world, config)
  known.set(world, { config, plan })
  return plan
}

/** All who sleep in the inn that morning. */
export const asleepAt = (world: World, config: Config): readonly Sleeper[] =>
  plannedIn(world, config)?.sleepers ?? []

/** The step of play at which that day begins, or a time of it in minutes after midnight. */
const stepOf = (world: World, minutes: number, config: Config) => {
  const { day } = reservedIn(world)!
  return stepsIn(
    (day + 1) * MINUTES_PER_DAY + minutes - config.startMinute,
    config,
  )
}

type When = Pick<GameState, "step" | "playFrom" | "visit">

type Now = Readonly<{
  plan: Plan
  /** So long after who brought them comes out of their room, below 0 before. */
  seconds: number
  /** The first step of the day, and that at which they come out, counted as states are. */
  begins: number
  leaves: number
}>

/** How far the morning is, or null before that day and once they are all gone. */
const nowIn = (
  world: World,
  { step, playFrom, visit }: When,
  alpha: number,
  config: Config,
): Now | null => {
  const isThere = visit !== null && "served" in visit
  const plan = isThere ? plannedIn(world, config) : null
  if (!plan || playFrom === null) return null
  const begins = playFrom + stepOf(world, config.newDay, config)
  const leaves = playFrom + stepOf(world, config.morningAfter.leaves, config)
  const seconds = (step + alpha - leaves) / config.stepsPerSecond
  return step < begins || seconds > plan.over
    ? null
    : { plan, seconds, begins, leaves }
}

/** Whether the children are still there. */
export const isMorningAfter = (world: World, when: When, config: Config) =>
  nowIn(world, when, 0, config) !== null

/** How far a morning with the children is, in seconds, for those who are up. */
export type Leaving = Readonly<{
  /** Since players get up, */
  since: number
  /** and until the front door shuts behind the last of the children. Above 0. */
  left: number
}>

/** How far that morning is, or null while players sleep, and once that door is shut. */
export const leavingOf = (
  world: World,
  state: When & Pick<GameState, "players">,
  config: Config,
): Leaving | null => {
  const now = nowIn(world, state, 0, config)
  if (!now || isNight(state)) return null
  const { leaves, wakeAt } = { ...config.morningAfter, ...config.bedtime }
  const asleep = stepsIn(leaves - wakeAt, config) / config.stepsPerSecond
  const since = asleep + now.seconds
  const left = now.plan.shuts - now.seconds
  return since < 0 || left <= 0 ? null : { since, left }
}

/**
 * How players sigh in the silence once the door has shut, in seconds: so long after it,
 * when they let the air go again, when they have a word to say, and how long it takes.
 */
export const SIGH = { after: 0.6, lets: 1.1, says: 2.3, lasts: 3.2 }

/** From when until when players sigh, and from when they say so, as steps of states. */
const sighIn = (
  world: World,
  { playFrom, visit }: When,
  config: Config,
): Readonly<{ since: number; says: number; until: number }> | null => {
  const plan =
    visit !== null && "served" in visit ? plannedIn(world, config) : null
  if (!plan || playFrom === null) return null
  const leaves = playFrom + stepOf(world, config.morningAfter.leaves, config)
  const from = leaves + (plan.shuts + SIGH.after) * config.stepsPerSecond
  const since = Math.ceil(from)
  const says = Math.ceil(from + SIGH.says * config.stepsPerSecond)
  return { since, says, until: says + config.answerSteps }
}

/** Whether who brought the children has paid on this day, as they do on their way out. */
export const haveJustPaid = (
  state: Pick<GameState, "step" | "playFrom" | "payments">,
  config: Config,
): boolean => {
  const { playFrom, payments } = state
  const dayAt = (step: number) =>
    dayOf(minutesAt(playStepAt({ step, playFrom }), config), config)
  return payments.some(
    ({ guest, paidAt }) =>
      guest === VISITOR && dayAt(paidAt) === dayAt(state.step),
  )
}

/** Whether the last of the children are out of the door, on that same morning. */
export const haveLeft = (world: World, when: When, config: Config): boolean => {
  const sigh = sighIn(world, when, config)
  return (
    sigh !== null &&
    when.step >= sigh.since - Math.ceil(SIGH.after * config.stepsPerSecond)
  )
}

/** The step since which players sigh, and that from which they say so, or null. */
export const sighOf = (
  world: World,
  when: When,
  config: Config,
): Readonly<{ since: number; says: number }> | null => {
  const sigh = sighIn(world, when, config)
  return sigh && when.step >= sigh.since && when.step < sigh.until
    ? { since: sigh.since, says: sigh.says }
    : null
}

/** What they turn out to have done at this step, the first of that day, or null. */
export const messAt = (
  world: World,
  when: When,
  config: Config,
): Mess | null => {
  const now = nowIn(world, when, 0, config)
  return now?.begins === when.step ? now.plan.mess : null
}

/**
 * Whether something lying in a room is theirs: a thing of their own room, anywhere else
 * on that day. Nobody holds it against the inn.
 */
export const isTheirs = (
  world: World,
  when: When,
  id: string,
  config: Config,
): boolean => {
  const reserved = reservedIn(world)
  return (
    reserved !== undefined &&
    dayOf(minutesAt(playStepAt(when), config), config) === reserved.day + 1 &&
    world.rooms[reserved.room].litter.some((thing) => thing.id === id)
  )
}

const smooth = (share: number) => {
  const by = Math.min(1, Math.max(0, share))
  return by * by * (3 - 2 * by)
}

/** Where somebody is on a way so many seconds on, and which way they are headed. */
const walkedAt = ({ way, from, pace }: Walk, seconds: number) => {
  const { corners, lengths } = way
  const ran = Math.min(longOf(way), Math.max(0, (seconds - from) * pace))
  const next = lengths.findIndex((length) => length > ran)
  const to = next === -1 ? corners.length - 1 : next
  const [start, end] = [corners[to - 1], corners[to]]
  const share = (ran - lengths[to - 1]) / (lengths[to] - lengths[to - 1])
  return {
    place: mixed(start, end, share),
    heading: Math.atan2(end.x - start.x, end.y - start.y),
    ran,
  }
}

/** A place as far as this from somebody, if they are nearer, and there is room there. */
const offPerson = (
  world: World,
  place: Place,
  person: Place,
  config: Config,
): Place => {
  const room = findRoom(world, place)
  const least = ROLLS * config.unitsPerTile
  const far = between(person, place)
  if (far >= least || far === 0 || room === undefined) return place
  const by = mixed(person, place, least / far)
  return groundOf(world, room, config).isFree(by) ? by : place
}

/** Every child who is there `alpha` steps after a state, round everybody in it. */
export const childrenLeftAt = (
  world: World,
  state: When & Pick<GameState, "players" | "guests">,
  alpha: number,
  config: Config,
): readonly ChildLeft[] => {
  const now = nowIn(world, state, alpha, config)
  if (!now) return []
  const { plan, seconds } = now
  // Sally only comes once they are out.
  const people = [...state.players, ...state.guests].map(({ place }) => place)
  const clear = (place: Place) =>
    people.reduce((at, person) => offPerson(world, at, person, config), place)
  return plan.sleepers.flatMap((sleeper, which): ChildLeft[] => {
    const walk = plan.leaves[which]
    const { way, from, pace, wakes } = walk
    if (seconds >= from + longOf(way) / pace) return []
    const up = smooth((seconds - wakes) / GETS_UP)
    const isOnFloor = sleeper.on === "floor"
    if (up < 1) {
      const place = mixed(sleeper.place, way.corners[0], up)
      return [
        {
          ...{ ...sleeper, which, up, ran: 0, pace: 0 },
          place: isOnFloor ? clear(place) : place,
        },
      ]
    }
    const { place, heading, ran } = walkedAt(walk, seconds)
    return [
      {
        ...{ ...sleeper, which, up, ran, place: clear(place) },
        // They look where they go once they do.
        heading,
        pace: seconds > from ? pace : 0,
      },
    ]
  })
}

/** Who brought them, while they are in bed. */
export type InBed = Readonly<{
  room: string
  place: Place
  /** How many steps they have been getting up for, or null while they sleep. */
  rises: number | null
}>

export const leaderInBed = (
  world: World,
  when: When,
  config: Config,
): InBed | null => {
  const now = nowIn(world, when, 0, config)
  if (!now?.plan.bed || when.step >= now.leaves) return null
  const rises = config.riseSteps + 1 - (now.leaves - when.step)
  return {
    ...{ room: reservedIn(world)!.room, place: now.plan.bed },
    rises: rises > 0 ? rises : null,
  }
}

/** Where whoever brought them is, once they are up, or null. */
export const leaderAt = (
  world: World,
  when: When,
  config: Config,
): Place | null => {
  const now = nowIn(world, when, 0, config)
  if (!now || now.seconds < 0) return null
  const { plan, seconds } = now
  const { comes, goes } = plan
  if (seconds < goes.from) return walkedAt(comes, seconds).place
  const isGone = seconds >= goes.from + longOf(goes.way) / goes.pace
  return isGone ? null : walkedAt(goes, seconds).place
}

/** The step from which they say how they liked it, counted as states are. */
const speaksFrom = ({ plan, leaves }: Now, { stepsPerSecond }: Config) =>
  leaves + Math.ceil(plan.speaks * stepsPerSecond)

/** What they say at the desk, since which step, or null for nothing. */
export const saidByLeader = (
  world: World,
  when: When,
  config: Config,
): Readonly<{ line: LineId; since: number }> | null => {
  const now = nowIn(world, when, 0, config)
  if (!now) return null
  const since = speaksFrom(now, config)
  return when.step >= since && now.seconds < now.plan.goes.from
    ? { line: SAYS, since }
    : null
}

/** Whether they pay at this step, and for which room. */
export const paysFor = (
  world: World,
  when: When,
  config: Config,
): string | null => {
  const now = nowIn(world, when, 0, config)
  return now && speaksFrom(now, config) === when.step
    ? reservedIn(world)!.room
    : null
}

/** Whether they come out of their room at this step, and which that is. */
export const leavesNow = (
  world: World,
  when: When,
  config: Config,
): string | null =>
  nowIn(world, when, 0, config)?.leaves === when.step
    ? reservedIn(world)!.room
    : null

/** The doors that are open for them at this moment, by their ids. */
export const doorsForThem = (
  world: World,
  when: When,
  config: Config,
): readonly string[] => {
  const now = nowIn(world, when, 0, config)
  if (!now) return []
  return now.plan.doors
    .filter(({ from, until }) => now.seconds >= from && now.seconds < until)
    .map(({ id }) => id)
}

/** Whether they have all left since, and players are over it: nothing more is to come. */
export const isAllOver = (world: World, when: When, config: Config) =>
  when.visit !== null &&
  when.playFrom !== null &&
  !isMorningAfter(world, when, config) &&
  when.step >= (sighIn(world, when, config)?.until ?? 0) &&
  dayOf(minutesAt(playStepAt(when), config), config) >
    (reservedIn(world)?.day ?? 0)

/** Whether one of them sleeps where somebody would sit down. */
export const isSleptIn = (
  world: World,
  when: When,
  down: Place,
  config: Config,
): boolean =>
  isMorningAfter(world, when, config) &&
  asleepAt(world, config).some(
    ({ on, place }) =>
      on !== "floor" && between(place, down) < config.unitsPerTile,
  )

/** Whether any of what they have done to the lobby is left there, on that day. */
export const isMessLeft = (
  world: World,
  state: When & Pick<GameState, "mud" | "litter">,
  config: Config,
): boolean => {
  const lobby = roomAt(world, world.desk)
  const isThere = ({ x, y }: Place) => findRoom(world, { x, y }) === lobby
  return (
    state.mud.some((patch) => patch.id.endsWith(KIDS) && isThere(patch)) ||
    Object.entries(state.litter).some(
      ([id, at]) =>
        at.kind === "floor" &&
        isThere(at) &&
        isTheirs(world, state, id, config),
    )
  )
}
