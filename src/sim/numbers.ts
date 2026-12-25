import type { Config } from "./config"
import { doorOf } from "./doors"
import { isHeldBy, without } from "./loose"
import { deal, randomBelow } from "./random"
import type { GameState, Loose } from "./state"
import { isStuck } from "./walking"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * The numbers on the doors of the guest rooms. On some later days all of them fall off at
 * once, and lie about in the hallway: see troubles.ts. A player picks one up like
 * anything else, and hangs it on a door. On its own it holds for good. On any other its
 * screws don't fit, so it falls off as soon as somebody uses that door. All are back in
 * the morning. Which rooms guests take for theirs meanwhile is up to astray.ts.
 */

type Numbers = Pick<GameState, "numbers" | "wrongNumbers">

const NUMBER = "number-"
/** The id of the number of a guest room, for when it is off its door. */
export const numberIdOf = (room: string): string => `${NUMBER}${room}`
/** The room that a number is of, by its id. */
export const roomOfNumber = (id: string): string => id.slice(NUMBER.length)

/** The room whose number hangs on the door of a room, or null if none does. */
export const numberOn = (
  { numbers, wrongNumbers }: Numbers,
  room: string,
): string | null => {
  if (Object.hasOwn(wrongNumbers, room)) return wrongNumbers[room]
  const isOff =
    Object.hasOwn(numbers, numberIdOf(room)) ||
    Object.values(wrongNumbers).includes(room)
  return isOff ? null : room
}

/** Whether a door has its own number on it. */
export const hasItsNumber = (state: Numbers, room: string): boolean =>
  numberOn(state, room) === room

/** A number that lies with its middle here, or as near as whole units go. */
const lyingAt = (
  { x, y }: Place,
  { numbers: { size } }: Config,
  aside = 0,
): Loose => ({
  kind: "floor",
  x: x + aside - Math.floor(size.width / 2),
  y: y - Math.floor(size.height / 2),
})

/** Where the numbers can come to lie: all along the hallway, a stretch for each. */
const spotsAlong = (
  world: World,
  rooms: readonly string[],
  drawnBefore: number,
  config: Config,
): Readonly<{ spots: readonly Place[]; random: number }> => {
  let random = drawnBefore
  const draw = (max: number) => {
    const drawn = randomBelow(random, max)
    random = drawn.random
    return drawn.value
  }
  const spots = rooms.map((own, i) => {
    const entrance = world.guestRooms[own].hallwayEntrance
    const name = roomAt(world, entrance)
    const { x, y, width, height } = world.rooms[name]
    const long = Math.floor(width / rooms.length)
    for (let tries = 0; tries < config.numbers.tries; tries += 1) {
      const spot = { x: x + i * long + draw(long), y: y + draw(height) }
      // Where somebody can stand, so that all can be got at
      const isFree = !isStuck(spot, world.rooms[name], config)
      if (isFree && roomAt(world, spot) === name) return spot
    }
    return entrance
  })
  return { spots, random }
}

/** The state once all numbers have fallen off their doors, where that is drawn. */
export const dropNumbers = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const rooms = Object.keys(world.guestRooms)
  const { troubles } = state
  const along = spotsAlong(world, rooms, troubles.random, config)
  const { dealt, random } = deal(along.spots, rooms.length, along.random)
  return {
    ...state,
    troubles: { ...troubles, random },
    numbers: Object.fromEntries(
      rooms.map((room, i) => [numberIdOf(room), lyingAt(dealt[i], config)]),
    ),
    wrongNumbers: {},
  }
}

/** What a tap with a number in hand does at a door that is without its own. */
export type HangNumberTap = Readonly<{
  kind: "hangNumber"
  id: string
  /** The guest room whose door it is. */
  room: string
}>

/** The doors that a number can be hung on, as seen from the hallway. */
export const doorsToHangOn = (
  world: World,
  state: Numbers,
  id: string,
  here: string,
): (Rect & Readonly<{ tap: HangNumberTap }>)[] =>
  Object.keys(world.guestRooms).flatMap((room) => {
    const inside = doorOf(world, room)
    const door = world.rooms[here].doors.find((each) => each.id === inside?.id)
    if (here === room || !door || hasItsNumber(state, room)) return []
    return [{ ...door, tap: { kind: "hangNumber", id, room } }]
  })

/** The numbers with the wrong one on this door down on the floor before it, if there is one. */
const knockedOff = (
  world: World,
  { numbers, wrongNumbers }: Numbers,
  room: string,
  config: Config,
): Numbers => {
  if (!Object.hasOwn(wrongNumbers, room)) return { numbers, wrongNumbers }
  const { hallwayEntrance } = world.guestRooms[room]
  const aside = config.numbers.size.width
  return {
    numbers: {
      ...numbers,
      [numberIdOf(wrongNumbers[room])]: lyingAt(hallwayEntrance, config, aside),
    },
    wrongNumbers: without(wrongNumbers, room),
  }
}

/**
 * The state after a player has hung a number on a door. It changes nothing if somebody
 * whose tap was settled before them has hung the right one there.
 */
export const hangNumber = <T extends Numbers>(
  world: World,
  state: T,
  { id, room }: HangNumberTap,
  playerId: string,
  config: Config,
): T => {
  const held = state.numbers[id]
  if (!held || !isHeldBy(held, playerId) || hasItsNumber(state, room))
    return state
  const { numbers, wrongNumbers } = knockedOff(world, state, room, config)
  const own = roomOfNumber(id)
  return {
    ...state,
    numbers: without(numbers, id),
    wrongNumbers:
      own === room ? wrongNumbers : { ...wrongNumbers, [room]: own },
  }
}

/**
 * The numbers at the end of a step: those on wrong doors that somebody has opened or shut
 * in it fall off, and all are back on their doors as a day begins.
 */
export const stepNumbers = (
  world: World,
  before: Pick<GameState, "doors" | "troubles">,
  state: GameState,
  config: Config,
): Numbers => {
  const { numbers, wrongNumbers, doors, troubles } = state
  const isNone = Object.keys({ ...numbers, ...wrongNumbers }).length === 0
  if (isNone) return { numbers, wrongNumbers }
  if (troubles.day > before.troubles.day)
    return { numbers: {}, wrongNumbers: {} }
  return Object.keys(wrongNumbers).reduce<Numbers>(
    (now, room) => {
      const { id } = doorOf(world, room)!
      return before.doors[id] === doors[id]
        ? now
        : knockedOff(world, now, room, config)
    },
    { numbers, wrongNumbers },
  )
}
