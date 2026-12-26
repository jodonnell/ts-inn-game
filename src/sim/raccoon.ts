import { isNight } from "./bedtime"
import { MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { allOpen, upToDoor } from "./goose"
import { isOverlapping } from "./world"
import { isRubbish, litterIn } from "./litter"
import { isBusy, isLooking } from "./minding"
import { nearestSays } from "./mouseOut"
import { isClosed } from "./openRooms"
import { wayIn } from "./pileUp"
import { randomBelow } from "@/src/shared/sim/random"
import { isWithin } from "./reach"
import {
  FAR_PER_TILE,
  floorOf,
  isShut,
  nearTo,
  reachedFrom,
  stepMouse,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import { withChanged } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest, Raccoon } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import {
  distance,
  isInStreet,
  middleOf,
  roomAt,
  type Litter,
  type Place,
  type World,
} from "./world"

/*
 * A raccoon comes in by the front door with rubbish of the street, and goes for that of the
 * inn. It gets about as a mouse does (scurrying.ts), and runs from players. But it opens
 * doors on its way to the fullest bin, digs out what is in it, and drops that wherever it
 * goes. It never opens the front door, so players have to, and drive it out. If nobody
 * does, it leaves by itself in the evening.
 */

/** Whether a raccoon is about. */
export const isRaccoonIn = ({ raccoon }: Pick<GameState, "raccoon">): boolean =>
  raccoon !== undefined

/** The state with a raccoon that runs in by the front door, unless one is about already. */
export const bringRaccoon = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const inside = insideFrontDoor(world)
  if (state.raccoon || !inside) return state
  const raccoon: Raccoon = {
    ...{ place: inside, sits: 0, flees: true },
    // As good as by chance
    random: randomBelow(state.step, 2 ** 31).random,
    way: wayIn(world, state, inside, config),
    loot: config.raccoon.brings,
  }
  return { ...state, raccoon }
}

type Around = Readonly<{
  world: World
  state: GameState
  floor: Floor
  config: Config
}>

const roomOfCell = ({ cells }: Floor, { cell }: Reached) => cells[cell].room

/** Where it can get to, in order of how far that is, if it opens all doors on the way. */
const allWays = ({ world, state, floor, config }: Around, { place }: Raccoon) =>
  reachedFrom(
    ...([
      floor,
      allOpen(world, state, config),
      floor.cellAt(place),
      [],
    ] as const),
    ...([0, Infinity] as const),
  )

/** The end of the way to the bin it likes best: the fullest, and of those the nearest. */
const wayToBin = (around: Around, raccoon: Raccoon) => {
  const { world, state, floor } = around
  const most = Math.max(0, ...Object.values(state.bins))
  if (most === 0) return undefined
  const ways = allWays(around, raccoon)
  const besides = Object.keys(state.bins)
    .filter((room) => state.bins[room] > 0)
    .flatMap((room) => {
      const at = middleOf(world.rooms[room].bin!)
      const farFrom = ({ cell }: Reached) => distance(floor.cells[cell].at, at)
      const inRoom = ways.filter(
        (way) => roomOfCell(floor, way) === room && !floor.cells[way.cell].door,
      )
      if (inRoom.length === 0) return []
      const way = inRoom.reduce((best, each) =>
        farFrom(each) < farFrom(best) ? each : best,
      )
      return [{ room, way }]
    })
  return besides.toSorted(
    (one, other) =>
      state.bins[other.room] - state.bins[one.room] ||
      one.way.far - other.way.far,
  )[0]
}

/** It sits down to do something, or runs along a way. */
const begin = (
  { way: _, flees: __, does: ___, ...raccoon }: Raccoon,
  change: Partial<Raccoon>,
): Raccoon => {
  void [_, __, ___]
  return { ...raccoon, sits: 0, ...change }
}

/** It goes on to the end of a way, or sits down to open the first shut door on it. */
const goTo = (
  { floor, state, config }: Around,
  raccoon: Raccoon,
  end: Reached,
): Raccoon => {
  const { way, door } = upToDoor(floor, state.doors, end)
  return way.from === undefined && door !== undefined
    ? begin(raccoon, { does: "opens", sits: config.raccoon.openSteps })
    : begin(raccoon, { way: wayTo(floor, way) })
}

/** It runs about with what it has, through open doors and also from room to room. */
const roam = (around: Around, raccoon: Raccoon): Raccoon => {
  const { world, state, floor, config } = around
  const { from, to } = config.raccoon.roams
  const start = floor.cellAt(raccoon.place)
  const doors = { ...state.doors, [frontDoorOf(world)!.id]: false }
  const ends = reachedFrom(
    ...([floor, doors, start, [], 0, to * FAR_PER_TILE] as const),
  ).filter(({ cell, far }) => far > 0 && !floor.cells[cell].door)
  const far = ends.filter((end) => end.far >= from * FAR_PER_TILE)
  const good = far.length > 0 ? far : ends
  if (good.length === 0) return begin(raccoon, { sits: 1 })
  const { value, random } = randomBelow(raccoon.random, good.length)
  return begin(raccoon, { random, way: wayTo(floor, good[value]) })
}

/** What it does next, once it has sat for long enough. */
const decide = (around: Around, raccoon: Raccoon): Raccoon => {
  const { world, floor, config } = around
  if (raccoon.leaves) {
    const out = floor.cellAt(world.wayOut!)
    const end = allWays(around, raccoon).find(({ cell }) => cell === out)
    return end ? goTo(around, raccoon, end) : roam(around, raccoon)
  }
  if (raccoon.loot > 0) return roam(around, raccoon)
  const bin = wayToBin(around, raccoon)
  if (!bin) return roam(around, raccoon)
  return bin.way.from
    ? goTo(around, raccoon, bin.way)
    : begin(raccoon, { does: "digs", sits: config.raccoon.digSteps })
}

/** The state once it is done with what it was at. */
const finish = (around: Around, raccoon: Raccoon): GameState => {
  const { world, state, floor, config } = around
  const done = begin(raccoon, { sits: 1 })
  if (raccoon.does === "digs") {
    const room = roomAt(world, raccoon.place)
    const { [room]: count = 0 } = state.bins
    if (count === 0) return { ...state, raccoon: done }
    const loot = raccoon.loot + 1
    const isOn = count > 1 && loot < config.raccoon.holds
    return {
      ...{ ...state, bins: { ...state.bins, [room]: count - 1 } },
      raccoon: {
        ...{ ...done, loot },
        ...(isOn && { does: "digs", sits: config.raccoon.digSteps }),
      },
    }
  }
  const start = floor.cellAt(raccoon.place)
  const door = floor.beside[start]
    .map(({ to }) => floor.cells[to].door)
    .find((id) => id !== undefined && !state.doors[id])
  const isFront = door === frontDoorOf(world)!.id
  return door === undefined || (isFront && !raccoon.leaves)
    ? { ...state, raccoon: done }
    : { ...state, raccoon: done, doors: { ...state.doors, [door]: true } }
}

/** Something lying with its middle here. */
const lyingAt = ({ x, y }: Place, { width, height }: Litter) => ({
  ...{ x: x - Math.floor(width / 2), y: y - Math.floor(height / 2) },
  ...{ width, height },
})

/**
 * The state with one thing dropped where it is, if there is room for it. That is some
 * rubbish of the inn which was thrown away. With none left it has nothing more to drop.
 */
const dropSome = (
  { world, state, floor, config }: Around,
  raccoon: Raccoon,
): GameState => {
  const { place, loot } = raccoon
  const kept = { ...state, raccoon }
  const room = roomAt(world, place)
  const isOnFloor = floor.cells[floor.cellAt(place)].door === undefined
  // Nobody could pick it up behind the counter.
  const isBehind = world.counter && isWithin(place, world.counter.behind)
  if (!isOnFloor || isBehind || isInStreet(world, place)) return kept
  const things = Object.entries(world.rooms)
    .filter(([name]) => !isClosed(world, state, name))
    .flatMap(([, { litter }]) => litter)
    .filter(
      ({ id, kind }) => isRubbish(kind) && state.litter[id].kind === "putAway",
    )
  if (things.length === 0) return { ...state, raccoon: { ...raccoon, loot: 0 } }
  const { value, random } = randomBelow(raccoon.random, things.length)
  const thing = things[value]
  const at = lyingAt(place, thing)
  const isFree = litterIn(world, state, room, config).every(
    (other) => !isOverlapping(at, other),
  )
  if (!isFree) return kept
  const { x, y } = at
  return {
    ...state,
    litter: { ...state.litter, [thing.id]: { kind: "floor", x, y } },
    raccoon: { ...raccoon, random, loot: loot - 1 },
  }
}

/** The state after it has moved, thought or worked for a step, or without it if it is gone. */
const act = (around: Around, before: Raccoon): GameState => {
  const { world, state, floor, config } = around
  const moves = {
    ...config,
    mouse: { ...config.mouse, ...config.raccoon.moves },
  }
  const isFree =
    !before.way &&
    !before.flees &&
    !isShut(floor, state.doors, before.place) &&
    !isInStreet(world, before.place)
  // On its way out it minds nobody.
  const players = before.leaves ? [] : state.players
  const seen = { players, doors: state.doors }
  const isAlone = nearTo(world, seen, before.place, moves).length === 0
  if (isFree && isAlone) {
    if (before.sits > 1)
      return { ...state, raccoon: { ...before, sits: before.sits - 1 } }
    return before.does
      ? finish(around, before)
      : { ...state, raccoon: decide(around, before) }
  }
  const moved = stepMouse(world, seen, before, moves)
  const { raccoon: _, ...without } = state
  void _
  if (!moved) return without
  const { does: __, ...others } = { ...before }
  void __
  const { way, flees, place, random, sits } = moved
  const { leaves, loot } = others
  const raccoon: Raccoon = {
    ...{ place, random, sits, loot },
    ...(way && { way }),
    ...(flees && { flees }),
    ...(leaves && { leaves }),
  }
  const isDue = state.step % config.raccoon.dropEvery === 0
  return isDue && loot > 0 && way
    ? dropSome(around, raccoon)
    : { ...state, raccoon }
}

/** What the player nearest to it says, as it runs from them or out of the door. */
const withWords = (
  world: World,
  before: Raccoon,
  state: GameState,
): GameState => {
  const { raccoon, players, step } = state
  if (!raccoon) return state
  const { place } = raccoon
  if (isInStreet(world, place)) {
    if (isInStreet(world, before.place)) return state
    return {
      ...state,
      players: nearestSays(players, place, "andStayOut", step),
    }
  }
  const isShutIn = !state.doors[frontDoorOf(world)!.id]
  const isNew = raccoon.flees && !before.flees
  const isInLobby = roomAt(world, place) === roomAt(world, world.desk)
  return isShutIn && isNew && isInLobby
    ? { ...state, players: nearestSays(players, place, "openForRaccoon", step) }
    : state
}

/** The guests, those of whom see it for the first time say so, and mind it. */
const seenBy = (
  world: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { raccoon, step } = state
  const within = config.mouse.seenTiles * config.unitsPerTile
  return state.guests.reduce((guests, guest): GameState["guests"] => {
    const isSeen =
      raccoon !== undefined &&
      !guest.sawRaccoon &&
      distance(guest.place, raccoon.place) <= within &&
      roomAt(world, guest.place) === roomAt(world, raccoon.place) &&
      isLooking(world, state, guest)
    const says = { line: "sawRaccoon", since: step } as const
    const next: Guest = isSeen
      ? {
          ...{ ...guest, sawRaccoon: true },
          ...(!isBusy(state, guest, config) && { says }),
        }
      : guest.sawRaccoon
        ? withoutSaid(guest, ["sawRaccoon"], step, config)
        : guest
    return next === guest ? guests : withChanged(guests, guest.id, () => next)
  }, state.guests)
}

/** The state at the end of a step, with what the raccoon does in it. */
export const stepRaccoon = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const guests = seenBy(world, before, config)
  const state = guests === before.guests ? before : { ...before, guests }
  const { raccoon } = state
  if (!raccoon) return state
  if (isNight(state)) {
    const { raccoon: _, ...without } = state
    void _
    return without
  }
  const isLate =
    timeOf(state, config) % MINUTES_PER_DAY >= config.raccoon.leavesAt
  const now: Raccoon =
    isLate && !raccoon.leaves
      ? begin(raccoon, { sits: 1, leaves: true })
      : raccoon
  const around = { world, state, floor: floorOf(world, config), config }
  return withWords(world, now, act(around, now))
}
