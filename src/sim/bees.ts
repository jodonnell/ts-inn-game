import { isNight } from "./bedtime"
import { MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isUsedCup } from "./cups"
import { isInSuite } from "./intruding"
import { nearestSays } from "./mouseOut"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  isShut,
  reachedFrom,
  wayTo,
} from "./scurrying"
import { shared } from "./shared"
import type { Bees, GameState, Guest, Player } from "./state"
import { insideFrontDoor } from "./ways"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * A swarm of bees that comes in by the front door on some later days: see troubles.ts. It
 * drifts about the inn, through open doors only, so players steer it by which they shut.
 * It goes after a cup of coffee, which has far too much sugar in it, wherever that lies or
 * whoever carries it: so it can be led out. By itself it stays inside, but once it is out
 * in the street it is gone for good. In the evening it finds its own way out, through
 * whatever keyhole there is.
 */

/** The state with bees just inside the front door. Nothing changes if there are some. */
export const releaseBees = (world: World, state: GameState): GameState => {
  const place = insideFrontDoor(world)
  if (state.bees || !place || isNight(state)) return state
  // As good as by chance
  const { random } = randomBelow(state.step, 2 ** 31)
  return {
    ...{ ...state, bees: { place, random, rests: 0 } },
    players: nearestSays(state.players, place, "beesLikeSugar", state.step),
  }
}

/** Whether bees are in the room of a guest, or its bathroom. */
export const hasBeesAtHome = (
  world: World,
  { bees }: Pick<GameState, "bees">,
  { room }: Pick<Guest, "room">,
): boolean =>
  bees !== undefined && room !== null && isInSuite(world, room, bees.place)

const withoutBees = ({ bees: _, ...state }: GameState): GameState => {
  void _
  return state
}

/** Whether a player is in the middle of them, which slows them down. */
export const isAmongBees = (
  world: World,
  { bees }: Pick<GameState, "bees">,
  { place }: Pick<Player, "place">,
  { bees: { slowTiles }, unitsPerTile }: Config,
): boolean =>
  bees !== undefined &&
  roomAt(world, bees.place) === roomAt(world, place) &&
  distance(bees.place, place) <= slowTiles * unitsPerTile

/** The players, of whom each who is among bees yelps now and then. */
const yelps = (
  world: World,
  state: GameState,
  config: Config,
): GameState["players"] => {
  const { step, players } = state
  if (step % config.bees.stingsEvery !== 0) return players
  return shared(
    players,
    players.map((player) => {
      const { away, inBed, talk, said } = player
      const isQuiet = !away && inBed === undefined && !talk && !said
      return isQuiet && isAmongBees(world, state, player, config)
        ? { ...player, said: { choice: "beeOuch" as const, since: step } }
        : player
    }),
  )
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
    ({ cell, from }) =>
      from && !cells[cell].door && !isInStreet(world, cells[cell].at),
  )
  const all = [...new Set(ends.map(({ cell }) => cells[cell].room))]
  if (all.length === 0) return bees
  const chance = randomBelow(bees.random, 100)
  const liked = all.filter((room) => Object.hasOwn(world.guestRooms, room))
  const isDrawn = liked.length > 0 && chance.value < config.bees.likesRooms
  const rooms = isDrawn ? liked : all
  const room = randomBelow(chance.random, rooms.length)
  const inIt = ends.filter(({ cell }) => cells[cell].room === rooms[room.value])
  const end = randomBelow(room.random, inIt.length)
  const rests = numberIn(config.bees.rests, end.random)
  return {
    ...{ place: bees.place, random: rests.random, rests: rests.value },
    way: wayTo(floor, inIt[end.value]),
  }
}

/** Where there is a cup of coffee, in hand or on a floor. It is half sugar. */
const sweetsIn = (
  { cups, players }: Pick<GameState, "cups" | "players">,
  { coffee: { cupSize } }: Config,
): readonly Place[] =>
  Object.entries(cups).flatMap(([id, cup]) => {
    if (isUsedCup(id)) return []
    if (cup.kind === "floor") {
      const { x, y } = cup
      return [{ x: x + cupSize.width / 2, y: y + cupSize.height / 2 }]
    }
    return players
      .filter((player) => player.id === cup.by && !player.away)
      .map(({ place }) => place)
  })

/** The bees on their way to the nearest of those that they smell, or null if there is none. */
const goAfterSweets = (
  world: World,
  state: GameState,
  { place, random }: Bees,
  config: Config,
): Bees | null => {
  const sweets = sweetsIn(state, config)
  if (sweets.length === 0) return null
  const floor = floorOf(world, config)
  const cells = new Set(sweets.map(floor.cellAt))
  const far = config.bees.smellTiles * FAR_PER_TILE
  const start = floor.cellAt(place)
  // The nearest first
  const end = reachedFrom(floor, state.doors, start, [], 0, far, 0).find(
    ({ cell }) => cells.has(cell),
  )
  if (!end) return null
  const way = wayTo(floor, end)
  return {
    ...{ place, random, rests: 0, smells: true },
    ...(way.length > 0 && { way }),
  }
}

/** The bees with what they do next, if they are to stay in the inn. */
const lookAround = (
  world: World,
  state: GameState,
  bees: Bees,
  config: Config,
): Bees => {
  if (state.step % config.bees.smellsEvery !== 0) return bees
  const after = goAfterSweets(world, state, bees, config)
  if (after || !bees.smells) return after ?? bees
  // It is gone, and so is what they were on their way to.
  const { place, random, rests } = bees
  return { place, random, rests }
}

/** The state at the end of a step, for the bees that are about. */
export const stepBees = (
  world: World,
  given: GameState,
  config: Config,
): GameState => {
  const state = given.bees
    ? { ...given, players: yelps(world, given, config) }
    : given
  const { bees: before, doors } = state
  if (!before) return state
  if (isNight(state)) return withoutBees(state)
  const { leavesAt, speed, sweetSpeed } = config.bees
  const bees = before.leaves ? before : lookAround(world, state, before, config)
  if (!bees.leaves) {
    const isLate = timeOf(state, config) % MINUTES_PER_DAY >= leavesAt
    const isOut = isInStreet(world, bees.place)
    if (isLate || isOut) {
      const { players, step } = state
      const seenOff = {
        ...state,
        ...(isOut && {
          players: nearestSays(players, bees.place, "andStayOut", step),
        }),
      }
      const leaving = setOffHome(world, state, bees, config)
      return leaving ? { ...seenOff, bees: leaving } : withoutBees(seenOff)
    }
  }
  const { way, ...still } = bees
  if (!way) {
    if (bees.leaves) return withoutBees(state)
    if (bees.smells) return { ...state, bees }
    return {
      ...state,
      bees:
        bees.rests > 0
          ? { ...bees, rests: bees.rests - 1 }
          : drift(world, state, bees, config),
    }
  }
  const on = goAlong(bees.place, way, bees.smells ? sweetSpeed : speed)
  // A door has been shut before them. Those in its doorway still get out of it.
  const floor = floorOf(world, config)
  const isHeld =
    isShut(floor, doors, on.place) && !isShut(floor, doors, bees.place)
  if (!bees.leaves && isHeld) return { ...state, bees: still }
  return {
    ...state,
    bees: {
      ...{ ...still, place: on.place },
      ...(on.way.length > 0 && { way: on.way }),
    },
  }
}
