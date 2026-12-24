import { minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { mayBegin } from "./disasters"
import { endingStartOf } from "./ending"
import { sendGoose } from "./goose"
import { toiletOf } from "./jobs"
import { isLoose, isUpForMouse } from "./mice"
import { withPatch } from "./mud"
import { canShoutFromRoom } from "./outage"
import { randomBelow } from "./random"
import { floorOf, reachedFrom, wayTo } from "./scurrying"
import type { GameState, Guest, Mouse, Mud } from "./state"
import { isSaidBy } from "./talking"
import { insideFrontDoor } from "./ways"
import {
  isOverlapping,
  middleOf,
  roomAt,
  type Place,
  type World,
} from "./world"

/*
 * The late afternoon of the first day, when everything goes wrong at once: a goose
 * storms in, a toilet runs over, and the mouse is back. All of it can be seen to, one
 * by one, and nothing of it is in the way of the ending.
 */

/** Who the water on the floor is by, in the id of its patch. */
export const WATER = "water"
/** Whether a patch is water, and no mud. */
export const isWater = ({ id }: Pick<Mud, "id">): boolean =>
  id.endsWith(`-${WATER}`)

/** What the guest shouts whose toilet runs over, one after the other. */
export const FLOOD_SHOUTS = [
  ...(["toiletRunsOver", "waterEverywhere", "bringAMop"] as const),
] as const satisfies readonly LineId[]

/** The step in which the toilet runs over, if the pile-up has begun. */
const floodAt = ({ pileUp }: GameState, { firstDay }: Config) =>
  pileUp === undefined ? undefined : pileUp + firstDay.toiletAfter

/** Whether this is the guest whose toilet runs over, and nobody has seen to it. */
export const isFlooded = (
  state: GameState,
  { wants }: Guest,
  config: Config,
): boolean => wants?.what === "toilet" && wants.since === floodAt(state, config)

/** Whose toilet it is: of who can shout for help, if there is anybody. */
const floodedOf = (world: World, state: GameState, config: Config) => {
  const able = state.guests.filter(
    ({ plan, room, wants, doing, seat }) =>
      (plan === "stay" || plan === "out") &&
      seat === undefined &&
      room !== null &&
      toiletOf(world, room) !== undefined &&
      !wants &&
      !isUpForMouse(doing) &&
      !state.guests.some(
        (each) => each.room === room && each.wants?.what === "toilet",
      ),
  )
  return (
    able.find((guest) => canShoutFromRoom(world, state, guest, config)) ??
    able[0]
  )
}

/**
 * Where water from the toilet of a guest room lies: before that, in the room, and in the
 * hallway, but nowhere under furniture.
 */
export const waterFrom = (
  world: World,
  room: string,
  { mudPatch, unitsPerTile }: Config,
): readonly Place[] => {
  const toilet = toiletOf(world, room)
  if (!toilet) return []
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[room]
  const beforeToilet = {
    x: middleOf(toilet).x,
    y: toilet.y + toilet.height + unitsPerTile / 2,
  }
  return [beforeToilet, interiorEntrance, hallwayEntrance]
    .map(({ x, y }) => ({ x: x + mudPatch.x, y: y + mudPatch.y }))
    .filter((place) => {
      const patch = { ...mudPatch, ...place }
      const { furniture } = world.rooms[roomAt(world, middleOf(patch))]
      return !furniture.some((each) => isOverlapping(each, patch))
    })
}

/** The toilet runs over, and the water gets as far as the hallway. */
const flood = (world: World, state: GameState, config: Config): GameState => {
  const { step } = state
  const guest = floodedOf(world, state, config)
  if (!guest) return state
  const { width, height } = config.mudPatch
  const mud = waterFrom(world, guest.room!, config)
    .map((place, i): Mud => ({
      ...{ ...place, width, height },
      ...{ id: `mud-${step + i}-${WATER}`, work: 0 },
    }))
    .reduce(withPatch, state.mud)
  // Who was about to ring the desk, or tried to, shouts instead.
  const { rings, calls, ...phone } = state.phone
  const isRinging = rings !== undefined && rings.by !== guest.id
  return {
    ...{ ...state, mud },
    phone: {
      ...{ ...phone, calls: calls.filter(({ by }) => by !== guest.id) },
      ...(isRinging && { rings }),
    },
    guests: state.guests.map((each) =>
      each === guest
        ? {
            ...{ ...each, wants: { what: "toilet", since: step } },
            // It is as good as a call.
            calledAt: Math.floor(minutesAt(playStepAt(state), config)),
          }
        : each,
    ),
  }
}

/** They shout about it now and then, for as long as nobody has seen to it. */
const shoutOfFlood = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const since = floodAt(state, config)
  if (since === undefined || state.step < since) return state
  const { step } = state
  const turn = (step - since) / config.firstDay.floodShoutEvery
  const isNext = Number.isInteger(turn)
  const guests = state.guests.map((guest): Guest => {
    const { says, ...silent } = guest
    const isOfIt = FLOOD_SHOUTS.some((line) => line === says?.line)
    // Once it is said, or there is nothing more to shout about.
    const now =
      says && isOfIt && isSaidBy(says, step, config) ? (silent as Guest) : guest
    if (!isNext || !isFlooded(state, guest, config)) return now
    if (!canShoutFromRoom(world, state, now, config)) return now
    const line = FLOOD_SHOUTS[turn % FLOOD_SHOUTS.length]
    return { ...now, says: { line, since: step } }
  })
  return guests.some((guest, i) => guest !== state.guests[i])
    ? { ...state, guests }
    : state
}

/** Where a mouse runs that comes in by the front door: as far into the lobby as it gets. */
const wayIn = (
  world: World,
  { doors }: GameState,
  from: Place,
  config: Config,
): readonly Place[] => {
  const floor = floorOf(world, config)
  const lobby = roomAt(world, world.desk)
  const ends = reachedFrom(
    ...([floor, doors, floor.cellAt(from), [], 0, Infinity] as const),
  ).filter(({ cell }) => floor.cells[cell].room === lobby)
  return wayTo(
    floor,
    ends.reduce((far, end) => (end.far > far.far ? end : far)),
  )
}

/**
 * A mouse of the inn that has gone is back, by the front door, and one that is about
 * still is. Its guest has no second scene: they mind it as others do.
 */
const bringMouse = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const [first] = Object.entries(state.mice)
  const inside = insideFrontDoor(world)
  if (!first || !inside) return state
  const [room, mouse] = first
  const isInItsScene = state.guests.some(
    (guest) => guest.room === room && isUpForMouse(guest.doing),
  )
  if (isLoose(mouse) || isInItsScene) return state
  const back: Mouse = {
    ...{ place: inside, sits: 0, flees: true },
    // As good as by chance
    random: randomBelow(state.step, 2 ** 31).random,
    way: wayIn(world, state, inside, config),
  }
  return { ...state, mice: { ...state.mice, [room]: back } }
}

/** It begins once somebody is in the lobby to see the goose come in, but not too late. */
const isDue = (world: World, state: GameState, config: Config): boolean => {
  const { pileUp: from, pileUpBy: by } = config.firstDay
  const last = stepsIn(by - config.startMinute, config)
  const now = playStepAt(state)
  if (state.pileUp !== undefined || now > last) return false
  if (!mayBegin(state, { from, by }, config)) return false
  const lobby = roomAt(world, world.desk)
  return (
    now === last ||
    state.players.some(
      ({ away, place }) => !away && roomAt(world, place) === lobby,
    )
  )
}

/** The state after a step of the first day, with what of it goes wrong in this one. */
export const stepPileUp = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (isDue(world, state, config))
    return { ...sendGoose(world, state, config), pileUp: state.step }
  if (state.pileUp === undefined) return state
  // Nobody shouts of anything in the ending.
  if (playStepAt(state) >= endingStartOf("headlights", state, config)) {
    const { pileUp: _, ...over } = state
    void _
    return over
  }
  const { toiletAfter, mouseAfter } = config.firstDay
  const since = state.step - state.pileUp
  if (since === mouseAfter) return bringMouse(world, state, config)
  const flooded = since === toiletAfter ? flood(world, state, config) : state
  return shoutOfFlood(world, flooded, config)
}
