import { isNight } from "./bedtime"
import { dayOf, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { FAR_PER_TILE, floorOf, goAlong, reachedFrom, wayTo } from "./scurrying"
import type { GameState, Walker } from "./state"
import {
  closetOf,
  fits,
  hallwayOf,
  isWhereWasherGoes,
  WASHER,
  spotOfWasher,
  wayOutOf,
} from "./washer"
import { type Work, workAfter } from "./jobs"
import { distance, middleOf, roomAt, type Place, type World } from "./world"

/*
 * The washer that walks. On some later days it shakes itself out of the supply closet,
 * throws the door open, and hops along the hallway from one guest's door to another, to
 * bang at each: see washerNoise.ts. It gets into no other room.
 *
 * It shies away from a player who comes near, straight ahead. So one can drive it against
 * a wall, where it is held for a moment before it slips away along that. Between two
 * players it can't get away at all. While it is held, its plug can be pulled. If nobody
 * does, it stops by itself after some hours.
 *
 * With its plug out it follows whoever has it by the cord, back into the closet, and there
 * into its place. Who gets too far ahead, or goes elsewhere, lets go of the cord, and
 * anybody can take it again. Wherever it is, it is back in its place by the next day.
 */

/** How far it moves at a time as it is worked out where it fits. */
const partsOf = ({ unitsPerTile }: Config) => unitsPerTile / 16

/** As near as it gets to the door of a guest room, right in front of it. */
const beforeDoor = (world: World, room: string, config: Config): Place => {
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[room]
  const part =
    Math.sign(interiorEntrance.y - hallwayEntrance.y) * partsOf(config)
  let place = hallwayEntrance
  for (;;) {
    const next = { x: place.x, y: place.y + part }
    if (part === 0 || !fits(world, next, config)) return place
    place = next
  }
}

/** The washer as it begins to do something else, in this step. */
const begin = (
  { way: _, until: __, ...before }: Walker,
  does: Walker["does"],
  since: number,
  more: Partial<Walker> = {},
): Walker => {
  void [_, __]
  // What its plug has had of work is nothing to its cord.
  const { work, ...others } = before
  const walker = does === "off" || work === undefined ? others : before
  return { ...walker, does, since, ...more }
}

/** One tile to the right, the left, the front or the back. */
type Side = Readonly<{ x: -1 | 0 | 1; y: -1 | 0 | 1 }>

/** Where it gets by going so far that way, as long as it fits. */
const straightOn = (
  world: World,
  from: Place,
  side: Side,
  far: number,
  config: Config,
): Place => {
  let place = from
  for (let gone = 0; gone < far;) {
    const part = Math.min(partsOf(config), far - gone)
    const next = { x: place.x + side.x * part, y: place.y + side.y * part }
    if (!fits(world, next, config)) return place
    place = next
    gone += part
  }
  return place
}

/** It sets off for another door than the last, along the hallway. */
const goOn = (
  world: World,
  walker: Walker,
  step: number,
  config: Config,
): Walker => {
  // Those of a wing are along another hallway.
  const doors = Object.entries(world.guestRooms).flatMap(
    ([room, { hallwayEntrance }]) =>
      room !== walker.door &&
      roomAt(world, hallwayEntrance) === hallwayOf(world)
        ? [room]
        : [],
  )
  if (doors.length === 0) return begin(walker, "bangs", step)
  const { value, random } = randomBelow(walker.random, doors.length)
  const door = doors[value]
  const { hallwayEntrance: ahead } = world.guestRooms[door]
  const { place } = walker
  const far = Math.abs(ahead.x - place.x)
  const side: Side = { x: ahead.x < place.x ? -1 : 1, y: 0 }
  // As it is, or else along the middle, where nothing stands
  const isFree = straightOn(world, place, side, far, config).x === ahead.x
  const y = isFree ? place.y : ahead.y
  const way = [
    { x: place.x, y },
    { x: ahead.x, y },
    beforeDoor(world, door, config),
  ]
  return begin(walker, "walks", step, { random, door, way })
}

/** The state in which the washer begins to shake, unless it is about already. */
export const setWasherOff = (world: World, state: GameState): GameState => {
  const place = spotOfWasher(world)
  if (!place || !wayOutOf(world)?.doorway || state.walker) return state
  const { step } = state
  // As good as by chance
  const { random } = randomBelow(step, 2 ** 31)
  const walker = { place, random, began: step, does: "shakes", since: step }
  return { ...state, walker: walker as Walker }
}

/** The way from its place to the hallway, through the door of the closet. */
const wayToHallway = (world: World): readonly Place[] => {
  const { rooms } = world
  const { markers } = rooms[closetOf(world)!]
  const { doorway, to } = wayOutOf(world)!
  const outside = rooms[to.room].markers[to.marker]
  const { x } = middleOf(doorway!)
  const inFront = Object.values(markers)[0]
  const spot = spotOfWasher(world)!
  return [
    { x: spot.x, y: inFront.y },
    { x, y: inFront.y },
    { x, y: outside.y },
  ]
}

/** The players who are up, and within so many tiles of it in the hallway. */
const nearTo = (
  world: World,
  { players }: GameState,
  { place }: Walker,
  within: number,
  { unitsPerTile }: Config,
): readonly Place[] =>
  players
    .filter(({ away, inBed }) => !away && inBed === undefined)
    .map((player) => player.place)
    .filter((each) => distance(each, place) <= within * unitsPerTile)
    .filter((each) => roomAt(world, each) === hallwayOf(world))

/** Which way it is straight away from somebody. */
const awayFrom = (from: Place, { x, y }: Place): Side => {
  const [right, down] = [x - from.x, y - from.y]
  return Math.abs(right) >= Math.abs(down)
    ? { x: right < 0 ? -1 : 1, y: 0 }
    : { x: 0, y: down < 0 ? -1 : 1 }
}

const SIDES: readonly Side[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

/** It slips away from who holds it, to a side that has room, but not past them. */
const slip = (
  world: World,
  walker: Walker,
  by: Place,
  step: number,
  config: Config,
): Walker => {
  const away = awayFrom(by, walker.place)
  const far = config.washer.slipTiles * config.unitsPerTile
  const ends = SIDES.filter(({ x, y }) => x * away.x + y * away.y >= 0).map(
    (side) => straightOn(world, walker.place, side, far, config),
  )
  const most = Math.max(...ends.map((end) => distance(end, walker.place)))
  const good = ends.filter((end) => distance(end, walker.place) === most)
  const { value, random } = randomBelow(walker.random, good.length)
  return begin(walker, "slips", step, { random, way: [good[value]] })
}

/** What it does with players right beside it. */
const besidePlayers = (
  world: World,
  { step }: GameState,
  walker: Walker,
  near: readonly Place[],
  config: Config,
): Walker => {
  const [first, second] = near
  if (second) {
    if (walker.does !== "held") return begin(walker, "held", step)
    const { until, ...pinned } = walker
    return until === undefined ? walker : pinned
  }
  const { place, does, until } = walker
  const { shySpeed, holds } = config.washer
  if (does === "held" && until !== undefined)
    return step < until ? walker : slip(world, walker, first, step, config)
  const side = awayFrom(first, place)
  const next = straightOn(world, place, side, shySpeed, config)
  if (distance(next, place) > 0) {
    const shying = does === "shies" ? walker : begin(walker, "shies", step)
    return { ...shying, place: next }
  }
  const { value, random } = numberIn(holds, walker.random)
  const held = does === "held" ? walker : begin(walker, "held", step)
  return { ...held, random, until: step + value }
}

/** It has no `walker` once it is back in its place. */
type Did = Readonly<{ walker?: Walker; opens?: string }>

/** The player who has it by the cord, while they are near enough and where it can go. */
const leaderOf = (
  world: World,
  { players }: GameState,
  { place, by }: Walker,
  { washer, unitsPerTile }: Config,
): Place | undefined => {
  const leader = players.find(({ id }) => id === by)
  if (!leader || leader.away || leader.inBed !== undefined) return undefined
  const isNear =
    distance(leader.place, place) <= washer.leashTiles * unitsPerTile
  return isNear && isWhereWasherGoes(world, leader.place)
    ? leader.place
    : undefined
}

/** It goes after who has it by the cord, or into its place from anywhere in the closet. */
const follow = (
  world: World,
  state: GameState,
  walker: Walker,
  config: Config,
): Walker | undefined => {
  const { followSpeed, followsTiles } = config.washer
  const { place } = walker
  if (roomAt(world, place) === closetOf(world)) {
    const next = goAlong(place, [spotOfWasher(world)!], followSpeed)
    return next.way.length > 0 ? { ...walker, place: next.place } : undefined
  }
  const { by, ...left } = walker
  if (by === undefined) return walker
  const leader = leaderOf(world, state, walker, config)
  if (!leader) return left
  if (distance(leader, place) <= followsTiles * config.unitsPerTile)
    return walker
  const floor = floorOf(world, config)
  const end = floor.cellAt(leader)
  const most = 2 * config.washer.leashTiles * FAR_PER_TILE
  const way = reachedFrom(
    ...([floor, state.doors, floor.cellAt(place), [], 0, most, 0] as const),
  ).find(({ cell }) => cell === end)
  // Behind a shut door it waits for them.
  if (!way) return walker
  const next = goAlong(place, wayTo(floor, way), followSpeed)
  return { ...walker, place: next.place }
}

/** The player who works on it, or the nearest of them, who then has it by the cord. */
const workerAt = (
  { players }: GameState,
  { place }: Walker,
): string | undefined =>
  players
    .filter(({ workIn }) => workIn !== undefined)
    .toSorted(
      (one, other) => distance(one.place, place) - distance(other.place, place),
    )[0]?.id

/** What it does in a step. */
const act = (
  world: World,
  state: GameState,
  walker: Walker,
  config: Config,
): Did => {
  const { step } = state
  const { shakesSteps, bangsSteps, speed, slipSpeed } = config.washer
  const { nearTiles, waryTiles, shySpeed } = config.washer
  const { does } = walker
  const spent = step - walker.since
  if (does === "off") return { walker: follow(world, state, walker, config) }
  if (step - walker.began >= stepsIn(config.washer.lasts, config))
    return { walker: begin(walker, "off", step) }
  if (does === "shakes")
    return spent < shakesSteps
      ? { walker }
      : {
          walker: begin(walker, "walks", step, { way: wayToHallway(world) }),
          opens: wayOutOf(world)!.id,
        }
  if (does === "slips") {
    const next = goAlong(walker.place, walker.way ?? [], slipSpeed)
    return {
      walker:
        next.way.length > 0
          ? { ...walker, ...next }
          : goOn(world, { ...walker, place: next.place }, step, config),
    }
  }
  const isOut = roomAt(world, walker.place) === hallwayOf(world)
  const near =
    isOut && fits(world, walker.place, config)
      ? nearTo(world, state, walker, nearTiles, config)
      : []
  if (near.length > 0)
    return { walker: besidePlayers(world, state, walker, near, config) }
  if (does === "shies") {
    // It runs on until they are some way off.
    const [behind] = nearTo(world, state, walker, waryTiles, config)
    const place =
      behind &&
      straightOn(
        ...([world, walker.place, awayFrom(behind, walker.place)] as const),
        ...([shySpeed, config] as const),
      )
    if (place && distance(place, walker.place) > 0)
      return { walker: { ...walker, place } }
  }
  if (does === "bangs")
    return {
      walker: spent < bangsSteps ? walker : goOn(world, walker, step, config),
    }
  if (does !== "walks") return { walker: goOn(world, walker, step, config) }
  const { place, way } = goAlong(walker.place, walker.way ?? [], speed)
  if (way.length > 0) {
    const next = { ...walker, place, way }
    // Nobody shuts it in once it has set off.
    return walker.door === undefined
      ? { walker: next, opens: wayOutOf(world)!.id }
      : { walker: next }
  }
  const there = { ...walker, place }
  return {
    walker:
      walker.door === undefined
        ? goOn(world, there, step, config)
        : begin(there, "bangs", step),
  }
}

/** The washer after a step in which this was worked on: its plug, or its cord. */
const workOnIt = (
  state: GameState,
  walker: Walker,
  worked: readonly Work[],
  { washer: { plugSteps, cordSteps } }: Config,
): Walker => {
  const { work: before = 0, ...rest } = walker
  const isOff = walker.does === "off"
  const work = workAfter(worked, WASHER, before)
  if (work >= (isOff ? cordSteps : plugSteps)) {
    const by = workerAt(state, walker)
    const off = isOff ? rest : begin(rest, "off", state.step)
    return { ...off, ...(by !== undefined && { by }) }
  }
  if (work === before) return walker
  return work > 0 ? { ...rest, work } : rest
}

/** The state at the end of a step, with what the washer does in it. */
export const stepWalker = (
  world: World,
  state: GameState,
  worked: readonly Work[],
  config: Config,
): GameState => {
  if (!state.walker) return state
  const { walker: before, ...others } = state
  const { step, playFrom } = state
  const [today, itsDay] = [step, before.began].map((each) =>
    dayOf(timeOf({ step: each, playFrom }, config), config),
  )
  if (isNight(state) || today > itsDay) return others
  const { walker, opens } = act(
    ...([world, state, workOnIt(state, before, worked, config)] as const),
    config,
  )
  return {
    ...others,
    ...(walker && { walker }),
    ...(opens !== undefined &&
      !state.doors[opens] && { doors: { ...state.doors, [opens]: true } }),
  }
}
