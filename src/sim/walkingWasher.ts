import type { Config } from "./config"
import { randomBelow } from "./random"
import { goAlong } from "./scurrying"
import type { GameState, Walker } from "./state"
import {
  findRoom,
  isOverlapping,
  middleOf,
  type Place,
  type Rect,
  type World,
} from "./world"

/*
 * The washer that walks. On some later days it shakes itself out of the supply closet,
 * throws the door open, and hops along the hallway from one guest's door to another, to
 * bang at each. It gets into no other room.
 */

/** The room that the washer belongs in, if there is one. */
export const closetOf = ({ rooms }: World): string | undefined =>
  Object.keys(rooms).find((name) =>
    rooms[name].furniture.some(({ kind }) => kind === "washer"),
  )

/** The door of that room, and the room behind it, which it walks about in. */
const wayOutOf = (world: World) => {
  const closet = closetOf(world)
  return closet === undefined ? undefined : world.rooms[closet].doors[0]
}
export const hallwayOf = (world: World): string | undefined =>
  wayOutOf(world)?.to.room

/** The middle of where it belongs. */
export const spotOfWasher = (world: World): Place | undefined => {
  const closet = closetOf(world)
  const piece =
    closet !== undefined &&
    world.rooms[closet].furniture.find(({ kind }) => kind === "washer")
  return piece ? middleOf(piece) : undefined
}

/** Whether a place is in one of the two rooms that it gets to. */
export const isWhereWasherGoes = (world: World, place: Place): boolean => {
  const room = findRoom(world, place)
  return (
    room !== undefined &&
    (room === closetOf(world) || room === hallwayOf(world))
  )
}

/** How much of the floor it takes up at a place. */
export const areaOfWasher = (
  { x, y }: Place,
  { washer, unitsPerTile }: Config,
): Rect => {
  const half = Math.round(washer.half * unitsPerTile)
  return { x: x - half, y: y - half, width: 2 * half, height: 2 * half }
}

/** Whether it fits in the hallway at a place, clear of walls and furniture. */
const fits = (world: World, place: Place, config: Config): boolean => {
  const { floors, walls, furniture } = world.rooms[hallwayOf(world)!]
  const area = areaOfWasher(place, config)
  const isOnFloor = floors.some(
    ({ x, y, width, height }) =>
      area.x >= x &&
      area.y >= y &&
      area.x + area.width <= x + width &&
      area.y + area.height <= y + height,
  )
  return (
    isOnFloor &&
    ![...walls, ...furniture].some((each) => isOverlapping(area, each))
  )
}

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
  { way: _, ...walker }: Walker,
  does: Walker["does"],
  since: number,
  more: Partial<Walker> = {},
): Walker => {
  void _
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

type Did = Readonly<{ walker?: Walker; opens?: string }>

/** What it does in a step. */
const act = (
  world: World,
  { step }: GameState,
  walker: Walker,
  config: Config,
): Did => {
  const { shakesSteps, bangsSteps, speed } = config.washer
  const spent = step - walker.since
  switch (walker.does) {
    case "shakes":
      return spent < shakesSteps
        ? { walker }
        : {
            walker: begin(walker, "walks", step, { way: wayToHallway(world) }),
            opens: wayOutOf(world)!.id,
          }
    case "walks": {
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
    case "bangs":
      return {
        walker: spent < bangsSteps ? walker : goOn(world, walker, step, config),
      }
  }
}

/** The state at the end of a step, with what the washer does in it. */
export const stepWalker = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
  if (!state.walker) return {}
  const { walker, opens } = act(world, state, state.walker, config)
  return {
    walker,
    ...(opens !== undefined && { doors: { ...state.doors, [opens]: true } }),
  }
}
