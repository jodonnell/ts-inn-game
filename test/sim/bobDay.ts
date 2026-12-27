import { bringBob } from "@/src/sim/bob"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { bodyOf } from "@/src/sim/standing"
import type { Bob, GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"
import { asleepSince, onlyResting } from "./tired"

/*
 * A later evening, with everybody asleep, on which somebody comes in who looks for his wife.
 */

const COMES_AT = CONFIG.troubles.fromDay * DAY + 22 * HOUR

export const lateEvening = (
  players: Readonly<Record<string, Place>> = { ann: world.desk },
): GameState => {
  const night = fridayNight(world)
  return {
    ...at(night, COMES_AT),
    guests: night.guests.map((guest) => ({
      ...onlyResting(guest),
      ...{ checksOut: 100, alarm: 100 * DAY },
      ...asleepSince(COMES_AT - HOUR),
    })),
    maid: { random: 1, day: CONFIG.troubles.fromDay },
    phone: { ...night.phone, day: CONFIG.troubles.fromDay, calls: [] },
    players: Object.entries(players).map(([id, place]) => ({ id, place })),
  }
}

export const withBob = (
  change: Partial<Bob> = {},
  players?: Readonly<Record<string, Place>>,
): GameState => {
  const state = bringBob(world, lateEvening(players), CONFIG)
  return { ...state, strayBob: { ...state.strayBob!, ...change } }
}

export const inFrontOf = (room: string): Place =>
  world.guestRooms[room].hallwayEntrance

/** The room of who he looks for, and one of somebody else's. */
export const roomsOf = ({ strayBob: bob, guests }: GameState) => {
  const wife = guests.find(({ id }) => id === bob?.wife)!
  const other = guests.find(
    (guest) => guest.room !== null && guest !== wife && guest.plan === "stay",
  )!
  return { wife: wife.room!, other: other.room! }
}

/** Him in the hallway in front of a room, with a player who has him by the arm. */
export const ledTo = (which: "wife" | "other", change: Partial<Bob> = {}) => {
  const state = withBob()
  const place = inFrontOf(roomsOf(state)[which])
  const { to: _, ...bob } = state.strayBob!
  void _
  return {
    ...state,
    players: [{ id: "ann", place }],
    strayBob: { ...bob, place, does: "follows", by: "ann", ...change } as Bob,
  }
}

/** With a player at a place. */
export const placed = (state: GameState, place: Place): GameState => ({
  ...state,
  players: state.players.map((player) =>
    player.id === "ann" ? { ...player, place } : player,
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

/** Where somebody stands right beside another. */
export const beside = (place: Place): Place => ({
  x: place.x + bodyOf({ place }, CONFIG).width,
  y: place.y,
})
