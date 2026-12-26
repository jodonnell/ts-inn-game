import { bodyOf } from "@/src/sim/standing"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf, type Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * A quiet later day, with one guest who stays, on which somebody who left rings about a
 * shoe.
 */

export const SHOE_DAY = CONFIG.troubles.fromDay
/** The room of the one who stays, */
export const ROOM = "room-2"
/** and the shoe in its wardrobe. */
export const SHOE = world.rooms[ROOM].litter.find(
  ({ kind }) => kind === "shoe",
)!.id
export const RINGS_AT = SHOE_DAY * DAY + 11 * HOUR

const PHONE = middleOf(world.phone!)
const { behind } = world.counter!
export const BY_PHONE: Place = {
  x: PHONE.x,
  y: behind.y + behind.height - CONFIG.playerHalfSize - 1,
}

/** A moment before it rings, with these players, and the one guest up and in their room. */
export const beforeShoe = (
  players: Readonly<Record<string, Place>> = { ann: BY_PHONE },
): GameState => {
  const night = fridayNight(world)
  const sleeper = night.guests.find(({ room }) => room === ROOM)!
  const guest: Guest = {
    ...outOfBed(onlyResting(sleeper)),
    ...{ doing: "reading", busyUntil: 100 * DAY, checksOut: 100 },
    ...{
      decided: SHOE_DAY,
      ...awakeSince(RINGS_AT - HOUR),
      // Nor do they want to get out yet.
      restless: { ...atEase.restless, at: RINGS_AT - 1 },
    },
  }
  const { craving: _, ...staying } = guest
  void _
  const start: GameState = {
    ...at(night, RINGS_AT - 1),
    guests: [staying],
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [
        room,
        room === ROOM ? { kind: "guest", id: staying.id } : "rack",
      ]),
    ),
    // Nobody else calls, and Sally has the day off.
    phone: { ...night.phone, day: SHOE_DAY, calls: [] },
    maid: { random: 1, day: SHOE_DAY },
    troubles: {
      ...{ random: 1, day: SHOE_DAY, seen: ["shoe"] },
      due: [{ id: "shoe", at: RINGS_AT }],
    },
    players: Object.entries(players).map(([id, place]) => ({ id, place })),
  }
  return start
}

const WARDROBE = world.rooms[ROOM].furniture.find(
  ({ kind }) => kind === "wardrobe",
)!
export const BY_WARDROBE: Place = {
  x: middleOf(WARDROBE).x,
  y: WARDROBE.y + WARDROBE.height + CONFIG.playerHalfSize + 1,
}

/** Somebody has been told of it, and nobody is on the phone any more. */
export const toldOf = (state: GameState): GameState => ({
  ...state,
  shoe: { id: SHOE, look: 1, told: state.step },
})

/** With a player at a place. */
export const placed = (
  state: GameState,
  place: Place,
  id = "ann",
): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === id ? { ...player, place } : player,
  ),
})

export const step = (state: GameState, inputs: Inputs = {}) =>
  tick(world, state, inputs)

/** The first state in which something is so, within so many steps. */
export const playUntil = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  inputs: Inputs = {},
  most = CONFIG.stepsPerDay / 2,
): GameState => {
  let state = start
  for (let i = 0; !isSo(state); i += 1) {
    if (i > most) throw new Error("It never came to that")
    state = step(state, inputs)
  }
  return state
}

export const isRinging = ({ phone }: GameState) => phone.rings !== undefined

/** Where somebody stands right beside another. */
export const beside = (place: Place): Place => ({
  x: place.x + bodyOf({ place }, CONFIG).width,
  y: place.y,
})
