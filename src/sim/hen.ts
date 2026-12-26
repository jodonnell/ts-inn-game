import { isNight } from "./bedtime"
import { MINUTES_PER_DAY, timeOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { isBoardedUp } from "./doors"
import { nearestSays } from "./mouseOut"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import {
  FAR_PER_TILE,
  floorOf,
  goAlong,
  reachedFrom,
  stepMouse,
  wayTo,
} from "./scurrying"
import { isBehindCounter } from "./standing"
import type { GameState, Hen } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import { isInStreet, roomAt, type Place, type World } from "./world"

/*
 * A hen that walks in from the street on some later days: see troubles.ts. She strolls about
 * where everybody does, and runs from who comes near, as the mouse does (scurrying.ts), so
 * that players drive her by where they walk. Once she is out on the street she is gone. If
 * nobody minds her, she goes home by herself in the evening, and pushes open what is shut.
 */

type Bird = NonNullable<Hen["bird"]>

/** The state with a hen that has just come in by the front door, unless there is one. */
export const sendHen = (
  world: World,
  state: GameState,
  config: Config = CONFIG,
): GameState => {
  const [door, inside] = [frontDoorOf(world), insideFrontDoor(world)]
  if (!door || !inside || state.hen?.bird) return state
  const { laid = 0, eggs = [] } = state.hen ?? {}
  // As good as by chance
  const { value, random } = numberIn(
    config.hen.lays,
    randomBelow(state.step, 2 ** 31).random,
  )
  const lays = Math.floor(timeOf(state, config)) + value
  return {
    ...state,
    doors: { ...state.doors, [door.id]: true },
    hen: { bird: { place: inside, random, sits: 1, lays }, laid, eggs },
  }
}

/** Whether she is at home there: where guests come by, and players can get at what she leaves. */
const isForHer = (world: World, place: Place): boolean => {
  const room = roomAt(world, place)
  const isPrivate = Object.entries(world.guestRooms).some(
    ([name, { bathroom }]) => room === name || room === bathroom,
  )
  const isShared =
    room === roomAt(world, world.desk) ||
    Object.values(world.guestRooms).some(
      ({ hallwayEntrance }) => roomAt(world, hallwayEntrance) === room,
    )
  return !isPrivate && isShared && !isBehindCounter(world, place)
}

/** She sets off for somewhere, straight across the floor. */
const stroll = (
  world: World,
  { doors }: Pick<GameState, "doors">,
  bird: Bird,
  config: Config,
): Bird => {
  const floor = floorOf(world, config)
  const far = config.hen.strollsTiles * FAR_PER_TILE
  const ends = reachedFrom(
    ...([floor, doors, floor.cellAt(bird.place), [], 0, far, 0] as const),
  ).filter(({ cell, from }) => {
    const { at, door } = floor.cells[cell]
    return from && !door && isForHer(world, at)
  })
  if (ends.length === 0) return bird
  const { value, random } = randomBelow(bird.random, ends.length)
  return { ...bird, random, sits: 0, way: wayTo(floor, ends[value]) }
}

/** The state once she has gone, with what she has left. */
const withoutBird = ({ hen, ...state }: GameState): GameState => {
  if (!hen || hen.eggs.length === 0) return state
  const { bird: _, ...left } = hen
  void _
  return { ...state, hen: left }
}

/** The hen after a step, with an egg under her if she sits and it is time for one. */
const withEgg = (
  world: World,
  { laid, eggs }: Hen,
  bird: Bird,
  now: number,
  config: Config,
): Hen => {
  const { lays, mostEggs } = config.hen
  const { place, way, random: drawnBefore } = bird
  const isDue = now >= bird.lays && eggs.length < mostEggs
  if (!isDue || way || bird.flees || !isForHer(world, place))
    return { bird, laid, eggs }
  const { value, random } = numberIn(lays, drawnBefore)
  return {
    bird: { ...bird, random, lays: Math.floor(now) + value },
    laid: laid + 1,
    eggs: [...eggs, { id: `egg-${laid}`, place }],
  }
}

/** A step of her way home, through doors that she pushes open. */
const goHome = (
  world: World,
  state: GameState,
  hen: Hen,
  bird: Bird,
  config: Config,
): GameState => {
  const floor = floorOf(world, config)
  const { doors } = state
  const open = Object.fromEntries(
    Object.keys(doors).map((id) => [
      id,
      !isBoardedUp(world, state, id, config),
    ]),
  )
  const end = floor.cellAt(world.wayOut!)
  const found = bird.goesHome
    ? undefined
    : reachedFrom(
        floor,
        open,
        floor.cellAt(bird.place),
        [],
        0,
        Infinity,
        0,
      ).find(({ cell }) => cell === end)
  const before = found ? wayTo(floor, found) : (bird.way ?? [])
  const { place, way } = goAlong(bird.place, before, config.hen.homeSpeed)
  if (way.length === 0) return withoutBird(state)
  const { door } = floor.cells[floor.cellAt(place)]
  const { random, lays } = bird
  return {
    ...state,
    ...(door !== undefined &&
      !doors[door] && { doors: { ...doors, [door]: true } }),
    hen: {
      ...hen,
      bird: { place, random, lays, way, sits: 0, goesHome: true },
    },
  }
}

/** The state at the end of a step, with what the hen does in it. */
export const stepHen = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { hen, step } = state
  if (!hen) return state
  // What is left is cleared away overnight.
  if (isNight(state))
    return withoutBird({ ...state, hen: { ...hen, eggs: [] } })
  const { bird } = hen
  if (!bird) return hen.eggs.length > 0 ? state : withoutBird(state)
  const now = timeOf(state, config)
  const isLate = now % MINUTES_PER_DAY >= config.hen.leavesAt
  if ((isLate && !isInStreet(world, bird.place)) || bird.goesHome)
    return goHome(world, state, hen, bird, config)
  const moves = { ...config, mouse: { ...config.mouse, ...config.hen.moves } }
  const run = stepMouse(world, state, bird, moves)
  if (!run) return withoutBird(state)
  const moved: Bird = { ...run, lays: bird.lays }
  // By herself she would rather stroll than run along walls.
  const next =
    !bird.way && moved.way && !moved.flees
      ? stroll(world, state, moved, config)
      : moved
  const isOut = isInStreet(world, next.place) && !isInStreet(world, bird.place)
  return {
    ...state,
    hen: withEgg(world, hen, next, now, config),
    ...(isOut && {
      players: nearestSays(state.players, next.place, "andStayOut", step),
    }),
  }
}
