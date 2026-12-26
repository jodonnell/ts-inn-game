import { bedOf, offOf, wayToBed } from "./beds"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { passageTowards } from "./doors"
import { deal, seedRandom } from "@/src/shared/sim/random"
import { lineSteps } from "./speech"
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
  distance,
  partWay,
} from "./world"

/*
 * Where the children sleep on the morning after, what they leave lying about, and how they
 * walk out: worked out once for a world, as none of it depends on the game. What is so at a
 * step of it is in morningAfter.ts.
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
export const ROLLS = 0.62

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
export const GETS_UP = 0.7

const WAKES_APART = 0.06

/** So many seconds after who brought them, and one after another, they are at the door. */
const FILE = { first: 0.6, apart: 0.16 }

/** So many seconds before and after them a door is open. */
const DOOR = 0.3

/** So many steps apart they snore, for as long as no music does it for them, */
export const SNORES_EVERY = 64

/** and so long it takes them, as in assets/sfx/snore.wav. */
export const SNORE_SECONDS = 2.3

/** How far a place is from an area, in units. */
const offArea = ({ x, y }: Place, area: Rect) =>
  distance(
    { x: 0, y: 0 },
    {
      x: Math.max(area.x - x, 0, x - area.x - area.width),
      y: Math.max(area.y - y, 0, y - area.y - area.height),
    },
  )

const isIn = (place: Place, area: Rect) => offArea(place, area) === 0

/** The room that was reserved, and on which day, if any was. */
export const reservedIn = ({ guestRooms }: World) => {
  const found = Object.entries(guestRooms).find(
    ([, { reservedOn }]) => reservedOn !== undefined,
  )
  return found && { room: found[0], day: found[1].reservedOn! }
}

/** Where somebody can stand in a room. */
export const groundOf = (world: World, room: string, config: Config) => {
  const { walls, furniture, fixtures, floors, doors } = world.rooms[room]
  const cart = [world.cart ?? []].flat()
  const things = [
    ...furniture,
    ...cart.filter((each) => findRoom(world, middleOf(each)) === room),
    ...fixtures,
  ]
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

/** So many of these spots at most, drawn by chance, and at least so far apart. */
const scattered = (
  spots: readonly Place[],
  count: number,
  apart: number,
  seed: number,
): readonly Place[] =>
  deal(spots, spots.length, seedRandom(seed)).dealt.reduce<Place[]>(
    (taken, spot) =>
      taken.length < count &&
      taken.every((each) => distance(each, spot) >= apart)
        ? [...taken, spot]
        : taken,
    [],
  )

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
    const count = Math.ceil(distance(way[i], to) / (GRID * tile))
    return Array.from({ length: count + 1 }, (_, at) =>
      partWay(way[i], to, count === 0 ? 0 : at / count),
    )
  })
  const packed = (place: string, count: number, seed: number) => {
    const { floor, isFree } = groundOf(world, place, config)
    const { doors } = world.rooms[place]
    const spots = spotsIn(floor, config).filter(
      (spot) =>
        isFree(spot) &&
        doors.every((door) => offArea(spot, door) >= PACKED_OFF.doors * tile) &&
        steps.every((step) => distance(step, spot) >= PACKED_OFF.way * tile),
    )
    return scattered(spots, count, PACKED_OFF.others * tile, seed).map(
      (spot, i): Sleeper => ({
        // Every which way
        ...{ place: spot, heading: (i * 2.4) % (2 * Math.PI), on: "floor" },
        sleeps: i % 5 === 4 ? "sits" : i % 2 === 0 ? "onBack" : "onFront",
      }),
    )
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
  const onCart = (world.cart ? [world.cart] : []).map((each): Sleeper => ({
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
      (spot) => distance(spot, middleOf(rug)),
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
    (one, other) => distance(one, way) - distance(other, way),
  )
  const alongHallway = spots
    .reduce<Place[]>(
      (taken, spot) =>
        taken.length < BY_WALL &&
        taken.every((each) => distance(each, spot) >= APART * tile)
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
          taken.every((each) => distance(each, spot) >= OFF_DOORS * tile),
      ),
      (spot) => distance(spot, middleOf(ownRug)),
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
    return scattered(spots, count, MESS.apart * unitsPerTile, seed)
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
export type Way = Readonly<{
  corners: readonly Place[]
  /** In tiles. */
  lengths: readonly number[]
  doors: readonly Readonly<{ id: string; from: number; until: number }>[]
}>

export const wayBetween = (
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
    const far = distance(corners[last], next) / config.unitsPerTile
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

export const longOf = ({ lengths }: Way) => lengths[lengths.length - 1]

/** Somebody who walks a way from a moment on, in seconds from when they come out. */
export type Walk = Readonly<{ way: Way; from: number; pace: number }>

export type Plan = Readonly<{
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

export const SAYS = "sleptWell" satisfies LineId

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
          (spot) => distance(spot, place),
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

const known = new WeakMap<World, WeakMap<Config, Plan | null>>()

/** What there is to it, which is worked out once for each config. */
export const plannedIn = (world: World, config: Config): Plan | null => {
  const plans = known.get(world) ?? new WeakMap<Config, Plan | null>()
  known.set(world, plans)
  const before = plans.get(config)
  if (before !== undefined) return before
  const plan = planOf(world, config)
  plans.set(config, plan)
  return plan
}
