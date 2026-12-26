import { isNight } from "./bedtime"
import { isUpset } from "./beds"
import { isLampLit } from "./bats"
import { timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { roomsInView } from "./doors"
import { BAT } from "./fears"
import { isInSuite } from "./intruding"
import { isBothered, isInScene, isLoose } from "./mice"
import { isBusy, isLooking } from "./minding"
import { nearestSays } from "./mouseOut"
import { isClosed } from "./openRooms"
import { called, stepScene } from "./panic"
import { randomBelow } from "@/src/shared/sim/random"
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
import { shared, withChanges } from "./shared"
import { withoutSaid } from "./speech"
import type { Bat, GameState, Guest, Mouse } from "./state"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * A bat in the inn. It comes to a guest's bedroom, and flies about the lamps of the room
 * that it is in. Once those are out, it goes to the nearest room that is lit, through open
 * doors only. So players lead it from room to room, and out of the front door. Who runs
 * near it, or another guest who shouts, drives it back the way it came.
 *
 * It gets about by the ways of the mouse, but doesn't mind what is in the open. It is gone
 * for good in the street, once everybody is in bed, or by itself after a few hours.
 *
 * Whoever stays in a room that it is in runs out of there, as from a mouse, and home again
 * as it is out.
 */

const isAbout = ({ away, inBed }: GameState["players"][number]) =>
  !away && inBed === undefined

/** Whether somebody is in their room, and free to be frightened out of it. */
const canFlee = (world: World, { mice }: GameState, guest: Guest): boolean => {
  const { room, plan, place, doing, bitten, through } = guest
  return (
    room !== null &&
    plan === "stay" &&
    doing !== undefined &&
    !bitten &&
    !through &&
    // One whose mouse is still to come waits for that.
    mice[room] !== "notYet" &&
    !isLoose(mice[room]) &&
    !isUpset(doing) &&
    !isBothered(doing) &&
    isInSuite(world, room, place)
  )
}

/** Whether there is anybody whom a bat could frighten out of their room now. */
const isAnybodyToFlee = (world: World, state: GameState): boolean =>
  state.guests.some((guest) => canFlee(world, state, guest))

/**
 * The state with a bat in one of the guest rooms, if there is none about yet: in one with
 * somebody in it to frighten, if there is any.
 */
export const bringBat = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const all = Object.keys(world.guestRooms).filter(
    (room) => !isClosed(world, state, room),
  )
  const taken = all.filter((room) =>
    state.guests.some(
      (guest) => guest.room === room && canFlee(world, state, guest),
    ),
  )
  const open = taken.length > 0 ? taken : all
  if (state.bat || open.length === 0) return state
  const { value, random } = randomBelow(state.random, open.length)
  const flies: Mouse = {
    ...{ place: world.guestRooms[open[value]].guestDestination, random },
    sits: 1,
  }
  const until = Math.floor(timeOf(state, config)) + config.bat.lasts
  // It goes on with the same numbers, and so do the rules.
  return { ...state, random, bat: { flies, until, dark: [], seenBy: [] } }
}

/** The state from which on one may come, for a while: the event of a later day. */
export const awaitBat = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  batComesBy: Math.floor(timeOf(state, config)) + config.troubles.bat.waits,
})

/** The bat that is due comes once somebody is in, or not at all if that takes too long. */
export const letBatIn = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.batComesBy === undefined) return state
  const { batComesBy, ...others } = state
  if (isAnybodyToFlee(world, state)) return bringBat(world, others, config)
  return timeOf(state, config) >= batComesBy ? others : state
}

/** Where those are who frighten it: who runs there, and another guest who has begun to shout. */
const scaredBy = (
  world: World,
  before: GameState["players"],
  { step, players, guests }: GameState,
  place: Place,
  { bat: { scaredTiles }, unitsPerTile }: Config,
): Place[] => {
  const runners = players.filter((player) => {
    const was = before.find(({ id }) => id === player.id)
    return isAbout(player) && was !== undefined && hasRun(was, player)
  })
  const shouters = guests.filter(
    // Whose room it was in screams all the time, and it would never get past them.
    ({ says, bat }) =>
      !bat && says?.since === step && DIALOGUE[says.line].isShouted,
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
  { doors }: GameState,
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
  state: GameState,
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
  state: GameState,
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
  state: GameState,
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

/** The bat, and who saw it off, after a step. */
const stepFlight = (
  world: World,
  before: GameState["players"],
  state: GameState,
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

/** A guest a step further with a bat in their room, or on their way home from it. */
const stepGuest = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Pick<GameState, "doors"> & Readonly<{ guest: Guest }> => {
  const { bat, doors, step } = state
  const { room } = guest
  if (room === null) return { guest, doors }
  const flies = bat?.flies ?? null
  if (guest.bat && isInScene(guest.doing))
    return stepScene(BAT, world, state, room, guest, flies, config)
  const isIn = flies !== null && isInSuite(world, room, flies.place)
  if (!isIn || !canFlee(world, state, guest)) return { guest, doors }
  const says = { line: BAT.screams[0], since: step + 1 }
  const { steps = 0 } = BAT.keptOf(guest)
  return { guest: { ...called(BAT.keep(guest, { steps })), says }, doors }
}

/** Whoever else sees it shrieks, once while it is about. */
const shriek = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "bat" | "guests"> => {
  const { bat, guests, step } = state
  if (!bat) return { bat, guests }
  const { place } = bat.flies
  const within = config.bat.seenTiles * config.unitsPerTile
  const sees = guests.filter(
    (guest) =>
      !guest.bat &&
      !bat.seenBy.includes(guest.id) &&
      isLooking(world, state, guest) &&
      !isBusy(state, guest, config) &&
      roomAt(world, guest.place) === roomAt(world, place) &&
      distance(guest.place, place) <= within,
  )
  if (sees.length === 0) return { bat, guests }
  const says = { line: "sawBat", since: step + 1 } as const
  return {
    bat: { ...bat, seenBy: [...bat.seenBy, ...sees.map(({ id }) => id)] },
    guests: guests.map((each) =>
      sees.includes(each) ? { ...each, says } : each,
    ),
  }
}

/** The state after a step of the bat, given where players were as it began. */
export const stepBat = (
  world: World,
  before: GameState["players"],
  state: GameState,
  config: Config,
): Pick<GameState, "bat" | "players" | "guests" | "doors"> => {
  const flown = withChanges(state, stepFlight(world, before, state, config))
  const seen = withChanges(flown, shriek(world, flown, config))
  const next = seen.guests.reduce<GameState>((now, each) => {
    const { guest, doors } = stepGuest(world, now, each, config)
    if (guest === each && doors === now.doors) return now
    const guests = now.guests.map((one) => (one === each ? guest : one))
    return { ...now, guests, doors }
  }, seen)
  const { bat, players, doors } = next
  const guests = shared(state.guests, next.guests).map((guest) =>
    withoutSaid(guest, ["sawBat"], state.step + 1, config),
  )
  return { bat, players, doors, guests: shared(state.guests, guests) }
}
