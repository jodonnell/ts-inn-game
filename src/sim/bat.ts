import { isNight } from "./bedtime"
import { isLampLit } from "./bats"
import { timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { roomsInView } from "./doors"
import { nearestSays } from "./mouseOut"
import { isClosed } from "./openRooms"
import { randomBelow } from "./random"
import { hasRun } from "./running"
import {
  FAR_PER_TILE,
  floorOf,
  isShut,
  reachedFrom,
  run,
  runOff,
  setOff,
  slipOut,
  wayTo,
  type Floor,
  type Reached,
} from "./scurrying"
import type { Bat, GameState, Mouse } from "./state"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * A bat in the inn. It comes to a guest's bedroom, and flies about the lamps of the room
 * that it is in. Once those are out, it goes to the nearest room that is lit, through open
 * doors only. So players lead it from room to room, and out of the front door. Who runs
 * near it, or a guest who shouts, drives it back the way it came.
 *
 * It gets about by the ways of the mouse, but doesn't mind what is in the open. It is gone
 * for good in the street, once everybody is in bed, or by itself after a few hours.
 */

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "players" | "guests" | "doors")
  | ("power" | "bat" | "closedRooms")
>

const isAbout = ({ away, inBed }: GameState["players"][number]) =>
  !away && inBed === undefined

/** The state with a bat in one of the guest rooms, if there is none about yet. */
export const bringBat = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const open = Object.keys(world.guestRooms).filter(
    (room) => !isClosed(world, state, room),
  )
  if (state.bat || open.length === 0) return state
  // As good as by chance
  const { value, random } = randomBelow(state.step, open.length)
  const flies: Mouse = {
    ...{ place: world.guestRooms[open[value]].guestDestination, random },
    sits: 1,
  }
  const until = Math.floor(timeOf(state, config)) + config.bat.lasts
  return { ...state, bat: { flies, until, dark: [] } }
}

/** Where those are who frighten it: who runs there, and a guest who has begun to shout. */
const scaredBy = (
  world: World,
  before: GameState["players"],
  { step, players, guests }: Around,
  place: Place,
  { bat: { scaredTiles }, unitsPerTile }: Config,
): Place[] => {
  const runners = players.filter((player) => {
    const was = before.find(({ id }) => id === player.id)
    return isAbout(player) && was !== undefined && hasRun(was, player)
  })
  const shouters = guests.filter(
    ({ says }) => says?.since === step && DIALOGUE[says.line].isShouted,
  )
  const room = roomAt(world, place)
  return [...runners, ...shouters]
    .map((each) => each.place)
    .filter(
      (at) =>
        roomAt(world, at) === room &&
        distance(at, place) <= scaredTiles * unitsPerTile,
    )
}

/** One of these ways, by chance, or it hangs there for a moment if there is none. */
const flyOne = (
  floor: Floor,
  flies: Mouse,
  ends: readonly Reached[],
  change: Partial<Mouse> = {},
): Mouse => {
  if (ends.length === 0) return setOff(flies, [])
  const { value, random } = randomBelow(flies.random, ends.length)
  return setOff(flies, wayTo(floor, ends[value]), { ...change, random })
}

/** Everywhere that it could fly to from where it is, the nearest first. */
const endsFor = (
  floor: Floor,
  doors: GameState["doors"],
  from: Place,
  mostTiles = Infinity,
): Reached[] =>
  reachedFrom(
    ...([floor, doors, floor.cellAt(from), [], 0] as const),
    ...([mostTiles * FAR_PER_TILE, 0] as const),
  ).filter(({ cell, from: before }) => before && !floor.cells[cell].door)

/** Away from who has frightened it: further from the street, if a door there is open. */
const flyBack = (
  floor: Floor,
  { doors }: Around,
  flies: Mouse,
  from: readonly Place[],
  { bat: { backTiles }, unitsPerTile }: Config,
): Mouse => {
  const { cells, cellAt, doorsToStreet } = floor
  const depthOf = (cell: number) => doorsToStreet.get(cells[cell].room) ?? 0
  const here = depthOf(cellAt(flies.place))
  const ends = endsFor(floor, doors, flies.place, backTiles)
  const deeper = ends.filter(({ cell }) => depthOf(cell) > here)
  if (deeper.length > 0) return flyOne(floor, flies, deeper, { flees: true })
  const awayOf = ({ cell }: Reached) =>
    Math.min(...from.map((each) => distance(each, cells[cell].at)))
  const inRoom = ends.filter(({ cell }) => depthOf(cell) === here)
  const most = Math.max(...inRoom.map(awayOf))
  const far = inRoom.filter((end) => awayOf(end) >= most - unitsPerTile)
  return flyOne(floor, flies, far, { flees: true })
}

/** To the light: about the lamps of its room, or else to the nearest room that is lit. */
const flyToLight = (
  world: World,
  floor: Floor,
  state: Around,
  flies: Mouse,
  { bat: { lampTiles, flits }, unitsPerTile }: Config,
): Mouse => {
  const { cells } = floor
  const here = roomAt(world, flies.place)
  const ends = endsFor(floor, state.doors, flies.place)
  const roomOf = ({ cell }: Reached) => cells[cell].room
  const lit = new Set(
    Object.keys(world.rooms).filter((room) => isLampLit(world, state, room)),
  )
  const nearest = ends.find((end) => lit.has(roomOf(end)))
  const to = lit.has(here) || !nearest ? here : roomOf(nearest)
  const inRoom = ends.filter((end) => roomOf(end) === to)
  if (!lit.has(to))
    return flyOne(
      floor,
      flies,
      inRoom.filter(({ far }) => far <= flits * FAR_PER_TILE),
    )
  const { lamps } = world.rooms[to]
  const byLamp = inRoom.filter(({ cell }) =>
    lamps.some(
      (lamp) => distance(lamp, cells[cell].at) <= lampTiles * unitsPerTile,
    ),
  )
  const all = byLamp.length > 0 ? byLamp : inRoom
  // Of the lamps, the nearest it could go to
  const near = all.filter(({ far }) => far <= all[0].far + flits * FAR_PER_TILE)
  return flyOne(floor, flies, near)
}

/** The bat a step further, or null once it is off into the night. */
const fly = (
  world: World,
  before: GameState["players"],
  state: Around,
  flies: Mouse,
  usual: Config,
): Mouse | null => {
  const { doors } = state
  const config = { ...usual, mouse: { ...usual.mouse, ...usual.bat.wings } }
  const floor = floorOf(world, config)
  const { place, way, flees, sits } = flies
  if (isShut(floor, doors, place)) return slipOut(floor, flies)
  if (isInStreet(world, place))
    return runOff(world, floor, doors, flies, config)
  if (way && flees) return run(floor, doors, flies, config)
  const scares = scaredBy(world, before, state, place, config)
  if (scares.length > 0) return flyBack(floor, state, flies, scares, config)
  if (way) return run(floor, doors, flies, config)
  if (sits > 1) return { ...flies, sits: sits - 1 }
  return flyToLight(world, floor, state, flies, config)
}

/** Whether it has had enough, and slips out by itself: unseen, if it can wait for that. */
const isOver = (
  world: World,
  state: Around,
  { flies, until }: Bat,
  config: Config,
): boolean => {
  const now = timeAfter(state, config)
  if (isNight(state) || now >= until + config.bat.waits) return true
  const seen = () => roomsInView(world, state.doors, roomAt(world, flies.place))
  return (
    now >= until &&
    !state.players.some(
      (player) =>
        isAbout(player) && seen().includes(roomAt(world, player.place)),
    )
  )
}

/** The bat after a step, given where players were as it began and have walked to. */
export const stepBat = (
  world: World,
  before: GameState["players"],
  state: Around,
  config: Config,
): Pick<GameState, "bat" | "players"> => {
  const { bat, players, step } = state
  if (!bat) return { bat, players }
  if (isOver(world, state, bat, config)) return { bat: null, players }
  const flies = fly(world, before, state, bat.flies, config)
  const isJustOut =
    flies !== null &&
    isInStreet(world, flies.place) &&
    !isInStreet(world, bat.flies.place)
  return {
    bat: flies && { ...bat, flies },
    players: isJustOut
      ? nearestSays(players, flies.place, "andStayOut", step + 1)
      : players,
  }
}
