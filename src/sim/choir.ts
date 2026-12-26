import { isAsleep } from "./beds"
import { hallwayDoorOf } from "./children"
import { isKevin } from "./alarmClocks"
import { hearsAtNight } from "./earplugs"
import { withEarned } from "./money"
import { stepsIn, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isSomebodyIn } from "./intruding"
import { randomBelow } from "@/src/shared/sim/random"
import { isWithin, nearestInReach } from "./reach"
import { floorOf, goAlong, reachedFrom, wayTo, type Floor } from "./scurrying"
import { shared } from "./shared"
import { wokenBy } from "./singing"
import { bodyOf } from "./standing"
import { isSaidBy, lineSteps } from "./speech"
import type { Choir, GameState, Guest, Player, Singer } from "./state"
import { AS_GUEST, frontDoorOf } from "./visitor"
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
 * with the door to the hallway shut.
 *
 * A player beside one of them can ask them to keep it down. They are quiet for a moment, and
 * come along with who asked, one with each player, until they are out in the street. There
 * they stay. Who loses their player goes back to sing. After a while they all go out by themselves, meet in
 * the street, and are off: with something nice and a tip, if hardly anybody woke.
 */

/** The lines of their song, in order. */
export const CHOIR_SONG = [
  ...(["choirBegins", "choirGoesOn", "choirSwells", "choirEnds"] as const),
] as const satisfies readonly LineId[]

const idOf = (number: number) => `choir-${number + 1}`

/** Whether one of a choir can have this id. */
export const isSingerId = (id: string, { choir: { members } }: Config) =>
  // Nearly all who are asked about are guests.
  id.startsWith("choir-") &&
  Array.from({ length: members }, (_, number) => idOf(number)).includes(id)

/** All that they say or sing. */
export const CHOIR_LINES: readonly LineId[] = [
  ...CHOIR_SONG,
  ...(["choirThanks", "choirSulks"] as const),
]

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
  const taken = new Set(state.guests.map(({ look }) => look))
  // Those that no guest has first
  const looks = Array.from(
    { length: config.arrivals.looks },
    (_, i) => i,
  ).toSorted((one, other) => Number(taken.has(one)) - Number(taken.has(other)))
  const singers = spotsOf(world, config).inside.map((spot, i) => ({
    ...{ id: idOf(i), place: wayOut, look: looks[i % looks.length] },
    way: wayFrom(world, null, wayOut, spot, config),
  }))
  // As good as by chance
  const { random } = randomBelow(step, 2 ** 31)
  return { ...state, choir: { random, since: step, singers, woke: 0 } }
}

/** Whether one of them stands in the inn and sings. */
export const singsNow = (
  { step, choir }: Pick<GameState, "step" | "choir">,
  { way, out, after, quiet = 0 }: Singer,
) =>
  choir?.ends === undefined &&
  !way &&
  !out &&
  after === undefined &&
  quiet <= step

/** What a tap beside one of them does: it asks them to be quiet, and to come along. */
export type CoaxTap = Readonly<{ kind: "coax"; singer: string }>

const leads = (choir: Choir, player: string) =>
  choir.singers.some(({ after }) => after === player)

/**
 * The one whom a player would ask from here: who sings, or, for a player whom nobody
 * comes along with, who is quiet for now.
 */
export const coaxTapOf = (
  world: World,
  state: GameState,
  { id, place }: Player,
  config: Config,
): CoaxTap | null => {
  const { choir } = state
  if (!choir || choir.ends !== undefined) return null
  const room = roomAt(world, place)
  const isFree = !leads(choir, id)
  const near = choir.singers
    .filter(({ out, after }) => !out && after === undefined)
    .filter((each) => isFree || singsNow(state, each))
    .filter((each) => roomAt(world, each.place) === room)
    .filter((each) => !isInStreet(world, each.place))
    .map((each) => ({ ...bodyOf(each, config), id: each.id }))
  const singer = nearestInReach(place, near, config)
  return singer ? { kind: "coax", singer: singer.id } : null
}

/** The choir once a player has asked one of them, from this step on. */
export const coax = (
  { choir }: Pick<GameState, "choir">,
  { singer: id }: CoaxTap,
  { id: player }: Player,
  since: number,
  { choir: { quietSteps } }: Config,
): Pick<GameState, "choir"> => {
  if (!choir) return {}
  const isFree = !leads(choir, player)
  const singers = choir.singers.map((each) => {
    if (each.id !== id || each.after !== undefined || each.out) return each
    const quiet = { ...each, quiet: since + quietSteps }
    if (!isFree) return quiet
    const { way: _, ...standing } = quiet
    void _
    return { ...standing, after: player }
  })
  return { choir: { ...choir, singers } }
}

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
  { way: _, after: __, ...singer }: Singer,
  number: number,
  config: Config,
): Singer => {
  void [_, __]
  const to = spotsOf(world, config).outside[number]
  const way = wayFrom(world, null, singer.place, to, config)
  return { ...singer, out: true, ...(way.length > 0 && { way }) }
}

/** They look where their player is every so many steps. */
const LOOKS_EVERY = 8

/** One who comes along with a player, on to where that one is by now. */
const comeAlong = (
  world: World,
  { step, players, doors }: GameState,
  singer: Singer,
  number: number,
  config: Config,
): Singer => {
  if (singer.after === undefined) return singer
  if (isInStreet(world, singer.place))
    return sentOut(world, singer, number, config)
  const { near, loses } = config.choir.follows
  const { way, after, ...standing } = singer
  const player = players.find(({ id }) => id === after)
  const far = player ? distance(player.place, singer.place) : Infinity
  const isLost =
    !player ||
    player.away ||
    player.inBed !== undefined ||
    far > loses * config.unitsPerTile
  if (isLost) {
    const spot = spotsOf(world, config).inside[number]
    const back = wayFrom(world, null, singer.place, spot, config)
    return { ...standing, ...(back.length > 0 && { way: back }) }
  }
  if (far <= near * config.unitsPerTile) return { ...standing, after }
  if (way && (step + number) % LOOKS_EVERY !== 0) return singer
  const next = wayFrom(world, doors, singer.place, player.place, config)
  return { ...standing, after, ...(next.length > 0 && { way: next }) }
}

type Woken = Pick<GameState, "guests"> & Pick<Choir, "random" | "woke">

/** The guests once a line has begun that so many sing. */
const wokenByLine = (
  world: World,
  state: GameState,
  { random: drawnBefore, woke: before }: Choir,
  voices: number,
  config: Config,
): Woken => {
  const { step, players, guests, doors } = state
  const { wakes } = config.choir
  const door = hallwayDoorOf(world)
  const isShut = door !== undefined && !doors[door.id]
  const percent = hearsAtNight(
    state,
    voices * (isShut ? wakes.shut : wakes.open),
    timeOf(state, config),
    config,
  )
  let [random, woke] = [drawnBefore, before]
  const next = guests.map((guest) => {
    if (guest.room === null || !isAsleep(guest) || isKevin(guest)) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    if (drawn.value >= percent) return guest
    woke += 1
    const isSomebodyThere = isSomebodyIn(world, players, guest.room)
    return wokenBy("heardChoir", guest, isSomebodyThere, step)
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
    singsNow({ step, choir }, each),
  ).length
  if (voices === 0) return { ...state, choir }
  const until = says
    ? says.since + lineSteps(says.line, config) + config.choir.breathSteps
    : step
  if (step < until) return { ...state, choir }
  const at = CHOIR_SONG.findIndex((line) => line === says?.line)
  const line = CHOIR_SONG[(at + 1) % CHOIR_SONG.length]
  const { guests, ...drawn } = wokenByLine(world, state, choir, voices, config)
  return {
    ...{ ...state, guests },
    choir: { ...choir, ...drawn, says: { line, since: step } },
  }
}

/** All are out: they say goodbye, by how it went, and there may be a tip. */
const sayGoodbye = (
  state: GameState,
  choir: Choir,
  config: Config,
): GameState => {
  const { step } = state
  const { mostWoken, tip } = config.choir
  const isGood = choir.woke <= mostWoken
  const line = isGood ? "choirThanks" : "choirSulks"
  return {
    ...state,
    ...(isGood && { earned: withEarned(state, tip, todayOf(state, config)) }),
    choir: { ...choir, ends: step, says: { line, since: step } },
  }
}

/** Once they have said that they go off down the street, and there is no choir any more. */
const goOff = (
  world: World,
  state: GameState,
  choir: Choir,
  config: Config,
): GameState => {
  const { says } = choir
  if (says && !isSaidBy(says, state.step, config)) return { ...state, choir }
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
      isTimeUp && !each.out
        ? sentOut(world, each, number, config)
        : comeAlong(world, { ...state, doors }, each, number, config)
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
  if (areOut) return sayGoodbye(now, next, config)
  return singOn(world, now, next, config)
}

/** Those whose voices are heard now: who sings, or all of them as they say goodbye. */
const voicesIn = (
  state: Pick<GameState, "step" | "choir">,
  config: Config,
): readonly Singer[] => {
  const { choir, step } = state
  if (!choir?.says || isSaidBy(choir.says, step, config)) return []
  return choir.ends === undefined
    ? choir.singers.filter((each) => singsNow(state, each))
    : choir.singers
}

/** Whether one of them, by their id, sings what the choir does now. */
export const isHeardSinging = (
  state: Pick<GameState, "step" | "choir">,
  id: string,
  config: Config,
): boolean =>
  state.choir?.says?.line !== "choirSulks" &&
  voicesIn(state, config).some((each) => each.id === id)

/**
 * A state as it is drawn and heard, with the choir among the guests. The first who sings
 * has the words for all of them.
 */
export const withChoir = (state: GameState, config: Config): GameState => {
  const { choir } = state
  if (!choir) return state
  const speaker = voicesIn(state, config).at(0)
  const singers = choir.singers.map((each): Guest => {
    const { id, look, place } = each
    return {
      // Of whom nobody has anything to ask
      ...{ ...AS_GUEST, id, look, place, room: null, plan: "leave" },
      ...(each === speaker && { says: choir.says }),
    }
  })
  return { ...state, guests: [...state.guests, ...singers] }
}
