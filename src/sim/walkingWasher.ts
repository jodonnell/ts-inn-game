import type { Config } from "./config"
import { numberIn, randomBelow } from "./random"
import { goAlong } from "./scurrying"
import type { GameState, Walker } from "./state"
import {
  closetOf,
  fits,
  hallwayOf,
  PLUG,
  spotOfWasher,
  wayOutOf,
} from "./washer"
import { workAfter } from "./jobs"
import { distance, middleOf, roomAt, type Place, type World } from "./world"

/*
 * The washer that walks. On some later days it shakes itself out of the supply closet,
 * throws the door open, and hops along the hallway from one guest's door to another, to
 * bang at each. It gets into no other room.
 *
 * It shies away from a player who comes near, straight ahead. So one can drive it against
 * a wall, where it is held for a moment before it slips away along that. Between two
 * players it can't get away at all. While it is held, its plug can be pulled.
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
  { way: _, until: __, ...walker }: Walker,
  does: Walker["does"],
  since: number,
  more: Partial<Walker> = {},
): Walker => {
  void [_, __]
  return { ...walker, does, since, ...more }
}

/** It sets off for another door than the last, along the middle of the hallway. */
const goOn = (
  world: World,
  walker: Walker,
  step: number,
  config: Config,
): Walker => {
  const doors = Object.keys(world.guestRooms).filter(
    (room) => room !== walker.door,
  )
  if (doors.length === 0) return begin(walker, "bangs", step)
  const { value, random } = randomBelow(walker.random, doors.length)
  const door = doors[value]
  const { hallwayEntrance: ahead } = world.guestRooms[door]
  const way = [
    { x: walker.place.x, y: ahead.y },
    { x: ahead.x, y: ahead.y },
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

/** The players who are up and near enough to it to have hold of it. */
const nearTo = (
  world: World,
  { players }: GameState,
  { place }: Walker,
  { washer, unitsPerTile }: Config,
): readonly Place[] =>
  players
    .filter(({ away, inBed }) => !away && inBed === undefined)
    .map((player) => player.place)
    .filter((each) => distance(each, place) <= washer.nearTiles * unitsPerTile)
    .filter((each) => roomAt(world, each) === hallwayOf(world))

/** One tile to the right, the left, the front or the back. */
type Side = Readonly<{ x: -1 | 0 | 1; y: -1 | 0 | 1 }>

/** Which way it is straight away from somebody. */
const awayFrom = (from: Place, { x, y }: Place): Side => {
  const [right, down] = [x - from.x, y - from.y]
  return Math.abs(right) >= Math.abs(down)
    ? { x: right < 0 ? -1 : 1, y: 0 }
    : { x: 0, y: down < 0 ? -1 : 1 }
}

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

/** It slips away along the wall that it is held against, to a side that has room. */
const slip = (
  world: World,
  walker: Walker,
  by: Place,
  step: number,
  config: Config,
): Walker => {
  const { x } = awayFrom(by, walker.place)
  const sides: readonly Side[] =
    x === 0
      ? [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
        ]
      : [
          { x: 0, y: 1 },
          { x: 0, y: -1 },
        ]
  const far = config.washer.slipTiles * config.unitsPerTile
  const ends = sides.map((side) =>
    straightOn(world, walker.place, side, far, config),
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
  const side = awayFrom(first, place)
  const next = straightOn(world, place, side, shySpeed, config)
  if (distance(next, place) > 0) {
    const shying = does === "shies" ? walker : begin(walker, "shies", step)
    return { ...shying, place: next }
  }
  if (does === "held" && until !== undefined)
    return step < until ? walker : slip(world, walker, first, step, config)
  const { value, random } = numberIn(holds, walker.random)
  const held = does === "held" ? walker : begin(walker, "held", step)
  return { ...held, random, until: step + value }
}

type Did = Readonly<{ walker: Walker; opens?: string }>

/** What it does in a step. */
const act = (
  world: World,
  state: GameState,
  walker: Walker,
  config: Config,
): Did => {
  const { step } = state
  const { shakesSteps, bangsSteps, speed, slipSpeed } = config.washer
  const { does } = walker
  const spent = step - walker.since
  if (does === "off") return { walker }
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
      ? nearTo(world, state, walker, config)
      : []
  if (near.length > 0)
    return { walker: besidePlayers(world, state, walker, near, config) }
  if (does === "bangs")
    return {
      walker: spent < bangsSteps ? walker : goOn(world, walker, step, config),
    }
  if (does !== "walks") return { walker: goOn(world, walker, step, config) }
  const { place, way } = goAlong(walker.place, walker.way ?? [], speed)
  if (way.length > 0) return { walker: { ...walker, place, way } }
  const there = { ...walker, place }
  return {
    walker:
      walker.door === undefined
        ? goOn(world, there, step, config)
        : begin(there, "bangs", step),
  }
}

/** How far its plug is out, after a step in which these jobs were worked on. */
const pull = (
  walker: Walker,
  worked: readonly string[],
  step: number,
  { washer: { plugSteps } }: Config,
): Walker => {
  const { work: before = 0, ...rest } = walker
  if (walker.does === "off") return walker
  const work = workAfter(worked, PLUG, before)
  if (work >= plugSteps) return begin(rest, "off", step)
  if (work === before) return walker
  return work > 0 ? { ...rest, work } : rest
}

/** The state at the end of a step, with what the washer does in it. */
export const stepWalker = (
  world: World,
  state: GameState,
  config: Config,
  { worked }: Readonly<{ worked: readonly string[] }>,
): Partial<GameState> => {
  if (!state.walker) return {}
  const before = pull(state.walker, worked, state.step, config)
  const { walker, opens } = act(world, state, before, config)
  return {
    walker,
    ...(opens !== undefined && { doors: { ...state.doors, [opens]: true } }),
  }
}
