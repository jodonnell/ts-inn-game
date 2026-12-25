import { isNight } from "./bedtime"
import { MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn, randomBelow } from "./random"
import { floorOf, goAlong, isShut, reachedFrom, wayTo } from "./scurrying"
import type { Bees, GameState } from "./state"
import { insideFrontDoor } from "./ways"
import { isInStreet, type World } from "./world"

/*
 * A swarm of bees that comes in by the front door on some later days: see troubles.ts. It
 * drifts about the inn, through open doors only, so players steer it by which they shut.
 * Once it is out in the street it is gone for good, and in the evening it finds its own
 * way out, through whatever keyhole there is.
 */

/** The state with bees just inside the front door. Nothing changes if there are some. */
export const releaseBees = (world: World, state: GameState): GameState => {
  const place = insideFrontDoor(world)
  if (state.bees || !place || isNight(state)) return state
  // As good as by chance
  const { random } = randomBelow(state.step, 2 ** 31)
  return { ...state, bees: { place, random, rests: 0 } }
}

const withoutBees = ({ bees: _, ...state }: GameState): GameState => {
  void _
  return state
}

/** They begin to leave, by the shortest way, or are gone at once if there is none. */
const setOffHome = (
  world: World,
  { doors }: Pick<GameState, "doors">,
  { place, random }: Bees,
  config: Config,
): Bees | null => {
  const floor = floorOf(world, config)
  if (!world.wayOut) return null
  const end = floor.cellAt(world.wayOut)
  const allOpen = Object.fromEntries(Object.keys(doors).map((id) => [id, true]))
  const start = floor.cellAt(place)
  const ways = reachedFrom(floor, allOpen, start, [], 0, Infinity, 0)
  const out = ways.find(({ cell }) => cell === end)
  return out?.from
    ? { place, random, rests: 0, leaves: true, way: wayTo(floor, out) }
    : null
}

/** They drift off to some spot in one of the rooms that they can get to. */
const drift = (
  world: World,
  { doors }: Pick<GameState, "doors">,
  bees: Bees,
  config: Config,
): Bees => {
  const floor = floorOf(world, config)
  const { cells, cellAt } = floor
  const start = cellAt(bees.place)
  const ends = reachedFrom(floor, doors, start, [], 0, Infinity, 0).filter(
    ({ cell, from }) => from && !cells[cell].door,
  )
  const rooms = [...new Set(ends.map(({ cell }) => cells[cell].room))]
  if (rooms.length === 0) return bees
  const room = randomBelow(bees.random, rooms.length)
  const inIt = ends.filter(({ cell }) => cells[cell].room === rooms[room.value])
  const end = randomBelow(room.random, inIt.length)
  const rests = numberIn(config.bees.rests, end.random)
  return {
    ...{ place: bees.place, random: rests.random, rests: rests.value },
    way: wayTo(floor, inIt[end.value]),
  }
}

/** The state at the end of a step, for the bees that are about. */
export const stepBees = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { bees, doors } = state
  if (!bees) return state
  if (isNight(state)) return withoutBees(state)
  const { leavesAt, speed } = config.bees
  if (!bees.leaves) {
    const isLate = timeOf(state, config) % MINUTES_PER_DAY >= leavesAt
    if (isLate || isInStreet(world, bees.place)) {
      const leaving = setOffHome(world, state, bees, config)
      return leaving ? { ...state, bees: leaving } : withoutBees(state)
    }
  }
  const { way, ...still } = bees
  if (!way) {
    if (bees.leaves) return withoutBees(state)
    return {
      ...state,
      bees:
        bees.rests > 0
          ? { ...bees, rests: bees.rests - 1 }
          : drift(world, state, bees, config),
    }
  }
  const on = goAlong(bees.place, way, speed)
  // A door has been shut on them.
  if (!bees.leaves && isShut(floorOf(world, config), doors, on.place))
    return { ...state, bees: still }
  return {
    ...state,
    bees: {
      ...{ ...still, place: on.place },
      ...(on.way.length > 0 && { way: on.way }),
    },
  }
}
