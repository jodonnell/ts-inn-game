import { isAsleep } from "./beds"
import { hallwayDoorOf } from "./children"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isSomebodyIn } from "./intruding"
import { randomBelow } from "./random"
import { isWithin } from "./reach"
import { floorOf, goAlong, reachedFrom, wayTo, type Floor } from "./scurrying"
import { shared } from "./shared"
import { wakeBySong } from "./singing"
import { lineSteps } from "./speech"
import type { Choir, GameState, Singer } from "./state"
import { frontDoorOf } from "./visitor"
import {
  distance,
  isInStreet,
  middleOf,
  placeOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * A choir that has nowhere else to rehearse comes in by the front door, early on a later
 * day, and sings in the lobby while people sleep. They all sing one line after another,
 * and with each of them any guest who sleeps can wake: less likely the fewer sing, and
 * with the door to the hallway shut. After a while they all go out by themselves, meet in
 * the street, and are off.
 */

/** The lines of their song, in order. */
export const CHOIR_SONG = [
  ...(["choirBegins", "choirGoesOn", "choirSwells", "choirEnds"] as const),
] as const satisfies readonly LineId[]

const idOf = (number: number) => `choir-${number + 1}`

/** Whether one of a choir can have this id. */
export const isSingerId = (id: string, { choir: { members } }: Config) =>
  Array.from({ length: members }, (_, number) => idOf(number)).includes(id)

/** So far from each other they stand, and from a door, in tiles. */
const APART = 1.3

/** So many places near a spot, for each to have their own. */
const spotsNear = (
  { cells }: Floor,
  middle: Place,
  isFit: (cell: Floor["cells"][number]) => boolean,
  { choir: { members }, unitsPerTile }: Config,
): readonly Place[] =>
  cells
    .filter((cell) => cell.door === undefined && isFit(cell))
    .map(({ at }) => ({ at, far: distance(at, middle) }))
    .toSorted((one, other) => one.far - other.far)
    .reduce<readonly Place[]>(
      (spots, { at }) =>
        spots.length < members &&
        spots.every((each) => distance(each, at) >= APART * unitsPerTile)
          ? [...spots, at]
          : spots,
      [],
    )

type Spots = Readonly<{ inside: readonly Place[]; outside: readonly Place[] }>

const known = new WeakMap<World, Spots>()

/** Where they stand to sing, and where they meet in the street, each by their number. */
const spotsOf = (world: World, config: Config): Spots => {
  const before = known.get(world)
  if (before) return before
  const { rooms, desk, counter } = world
  const floor = floorOf(world, config)
  const lobby = roomAt(world, desk)
  const door = frontDoorOf(world)!
  const outside = placeOf(rooms, door.to)
  const off = APART * config.unitsPerTile
  const isClear = (at: Place) =>
    !(
      counter &&
      [counter.front, counter.behind].some((each) => isWithin(at, each))
    ) && rooms[lobby].doors.every((each) => distance(middleOf(each), at) > off)
  const spots = {
    inside: spotsNear(
      floor,
      middleOf(rooms[lobby].floors[0]),
      ({ room, at }) => room === lobby && isClear(at),
      config,
    ),
    outside: spotsNear(
      floor,
      outside,
      ({ room, at }) => room === door.to.room && distance(outside, at) > off,
      config,
    ),
  }
  known.set(world, spots)
  return spots
}

/** The way from one place to another, through any door or only through open ones. */
const wayFrom = (
  world: World,
  doors: GameState["doors"] | null,
  from: Place,
  to: Place,
  config: Config,
): readonly Place[] => {
  const floor = floorOf(world, config)
  const open = Object.fromEntries(
    Object.values(world.rooms).flatMap((room) =>
      room.doors.map(({ id }) => [id, true]),
    ),
  )
  const end = floor.cellAt(to)
  const way = reachedFrom(
    ...([floor, doors ?? open, floor.cellAt(from), [], 0] as const),
    ...([Infinity, 0] as const),
  ).find(({ cell }) => cell === end)
  return way ? wayTo(floor, way) : []
}

/**
 * The state with the choir at the end of the street, on its way in. Nothing changes if it
 * is there already, before play has begun, or in an inn without a front door.
 */
export const sendChoir = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, choir } = state
  const { wayOut } = world
  if (choir || playFrom === null || !wayOut || !frontDoorOf(world)) return state
  const singers = spotsOf(world, config).inside.map((spot, i) => ({
    ...{ id: idOf(i), place: wayOut, look: i % config.arrivals.looks },
    way: wayFrom(world, null, wayOut, spot, config),
  }))
  // As good as by chance
  const { random } = randomBelow(step, 2 ** 31)
  return { ...state, choir: { random, since: step, singers, woke: 0 } }
}

/** Whether one of them stands in the inn and sings. */
export const singsNow = ({ choir }: Pick<GameState, "choir">, singer: Singer) =>
  choir?.ends === undefined && !singer.way && !singer.out

/** One who goes on along their way, and opens a shut door on it. */
const walkOn = (
  world: World,
  doors: GameState["doors"],
  { way = [], ...singer }: Singer,
  config: Config,
): Readonly<{ singer: Singer; doors: GameState["doors"] }> => {
  const next = goAlong(singer.place, way, config.choir.speed)
  const floor = floorOf(world, config)
  const { door } = floor.cells[floor.cellAt(next.place)]
  return {
    singer: {
      ...{ ...singer, place: next.place },
      ...(next.way.length > 0 && { way: next.way }),
    },
    doors:
      door !== undefined && !doors[door] ? { ...doors, [door]: true } : doors,
  }
}

/** One of them who sets off for the spot in the street that is theirs. */
const sentOut = (
  world: World,
  { way: _, ...singer }: Singer,
  number: number,
  config: Config,
): Singer => {
  void _
  const to = spotsOf(world, config).outside[number]
  const way = wayFrom(world, null, singer.place, to, config)
  return { ...singer, out: true, ...(way.length > 0 && { way }) }
}

type Woken = Pick<GameState, "guests"> & Pick<Choir, "random" | "woke">

/** The guests once a line has begun that so many sing. */
const wokenBy = (
  world: World,
  { step, players, guests, doors }: GameState,
  { random: drawnBefore, woke: before }: Choir,
  voices: number,
  { choir: { wakes } }: Config,
): Woken => {
  const door = hallwayDoorOf(world)
  const isShut = door !== undefined && !doors[door.id]
  const percent = voices * (isShut ? wakes.shut : wakes.open)
  let [random, woke] = [drawnBefore, before]
  const next = guests.map((guest) => {
    if (guest.room === null || !isAsleep(guest)) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    if (drawn.value >= percent) return guest
    woke += 1
    return wakeBySong(guest, isSomebodyIn(world, players, guest.room), step)
  })
  return { guests: shared(guests, next), random, woke }
}

/** The next line of their song, once the one before is over, and a breath. */
const singOn = (
  world: World,
  state: GameState,
  choir: Choir,
  config: Config,
): GameState => {
  const { step } = state
  const { says } = choir
  const voices = choir.singers.filter((each) =>
    singsNow({ choir }, each),
  ).length
  if (voices === 0) return { ...state, choir }
  const until = says
    ? says.since + lineSteps(says.line, config) + config.choir.breathSteps
    : step
  if (step < until) return { ...state, choir }
  const at = CHOIR_SONG.findIndex((line) => line === says?.line)
  const line = CHOIR_SONG[(at + 1) % CHOIR_SONG.length]
  const { guests, ...drawn } = wokenBy(world, state, choir, voices, config)
  return {
    ...{ ...state, guests },
    choir: { ...choir, ...drawn, says: { line, since: step } },
  }
}

/** Once all are out they go off down the street, and there is no choir any more. */
const goOff = (
  world: World,
  state: GameState,
  choir: Choir,
  config: Config,
): GameState => {
  const end = world.wayOut!
  const near = config.unitsPerTile
  const singers = choir.singers
    .filter(({ place }) => distance(place, end) > near)
    .map((each) => {
      if (each.way) return each
      const way = wayFrom(world, null, each.place, end, config)
      return way.length > 0 ? { ...each, way } : each
    })
    // Who finds no way has gone.
    .filter(({ way }) => way)
  const { choir: _, ...without } = state
  void _
  return singers.length > 0
    ? { ...state, choir: { ...choir, singers } }
    : without
}

/** The state at the end of a step, with the choir a bit further. */
export const stepChoir = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, choir } = state
  if (!choir) return state
  const { since, singers } = choir
  const { apartSteps, stays } = config.choir
  const isTimeUp = step >= since + stepsIn(stays, config)
  let { doors } = state
  const walked = singers.map((each, number) => {
    // One after another, from the end of the street
    if (step < since + number * apartSteps) return each
    const singer =
      isTimeUp && !each.out ? sentOut(world, each, number, config) : each
    if (!singer.way) return singer
    const next = walkOn(world, doors, singer, config)
    doors = next.doors
    return next.singer
  })
  const now = { ...state, doors }
  const next = { ...choir, singers: walked }
  if (choir.ends !== undefined) return goOff(world, now, next, config)
  const areOut = walked.every(
    ({ out, way, place }) => out && !way && isInStreet(world, place),
  )
  if (areOut) return { ...now, choir: { ...next, ends: step } }
  return singOn(world, now, next, config)
}
