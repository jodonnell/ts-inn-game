import type { Config } from "../config"
import { isClosed } from "../openRooms"
import { outsideOf } from "../priscilla"
import { randomBelow } from "@/src/shared/sim/random"
import type { GameState } from "../state"
import { lengthOfWay } from "../strolling"
import { middleOf, roomAt, type World } from "../world"

/*
 * Behind the wardrobe of which guest room Ida Thripp has left something, and what she remembers
 * of it. It goes by how the inn is built, whichever rooms it has.
 */

export type Clues = Readonly<{
  /** It is among the half of the rooms that are nearest to the phone. */
  isNear: boolean
  /** It is on the side of its hallway where the sun comes up. */
  isSunny: boolean
}>

const cache = new WeakMap<World, Readonly<Record<string, Clues>>>()

/** Those of all guest rooms. */
const cluesIn = (
  world: World,
  config: Config,
): Readonly<Record<string, Clues>> => {
  const known = cache.get(world)
  if (known) return known
  const rooms = Object.keys(world.guestRooms)
  const desk = { place: world.desk }
  const farOf = (room: string) =>
    lengthOfWay(world, desk, outsideOf(world, room), config)
  const byWay = rooms.toSorted((one, other) => farOf(one) - farOf(other))
  const clues = Object.fromEntries(
    rooms.map((room) => {
      const hallway = world.rooms[roomAt(world, outsideOf(world, room))]
      const [own, its] = [middleOf(world.rooms[room]), middleOf(hallway)]
      const isAlong = hallway.width >= hallway.height
      return [
        room,
        {
          isNear: byWay.indexOf(room) < rooms.length / 2,
          isSunny: isAlong ? own.y < its.y : own.x < its.x,
        },
      ]
    }),
  )
  cache.set(world, clues)
  return clues
}

export const cluesOf = (world: World, room: string, config: Config): Clues =>
  cluesIn(world, config)[room]

/**
 * The room in which it is, for as long as that is open. Else it was another all along, and one
 * that she could have meant, if there is any.
 */
export const roomOfPanel = (
  world: World,
  state: GameState,
  config: Config,
): string => {
  const last = state.stories?.ida?.room
  const all = Object.keys(world.guestRooms)
  const open = all.filter((room) => !isClosed(world, state, room, config))
  if (last !== undefined && open.includes(last)) return last
  const meant = last === undefined ? undefined : cluesOf(world, last, config)
  const alike = open.filter((room) => {
    const { isNear, isSunny } = cluesOf(world, room, config)
    return isNear === meant?.isNear && isSunny === meant.isSunny
  })
  const from = alike.length > 0 ? alike : open.length > 0 ? open : all
  // As good as by chance, and nothing else is drawn in another way for it
  const seed = randomBelow(state.random, 2 ** 31).random
  return from[randomBelow(seed, from.length).value]
}
