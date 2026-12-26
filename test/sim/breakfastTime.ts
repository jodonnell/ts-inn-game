import { expect } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import type { KitchenPiece } from "@/src/sim/cooking"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { NEVER, morning } from "./downstairs"
import { frozenTick } from "./frozen"
import { ALL_REPAIRED, DAY, HOUR, NOBODY_COMES, QUIET_DAYS } from "./saturday"
import { guestOf, withGuest } from "./states"

/*
 * Guests who order breakfast, in an inn whose kitchen is open.
 */

/** The evening on which they order, and the morning after. */
export const EVENING = 2
export const MORNING = EVENING + 1

/** Everybody who can wants breakfast, nobody wants to get out before it, and nothing goes wrong. */
export const HUNGRY: Config = {
  ...{ ...NEVER, troubles: QUIET_DAYS.troubles },
  breakfast: { ...CONFIG.breakfast, percent: 100 },
}

export const ROOMS = ["room-2", "room-3"] as const
export const EATER = "sleeper-room-2-1"

/** The kitchen, open for a while. */
export const OPEN = {
  innOwns: ["kitchen"],
  kitchen: { opensOn: 1 },
} as const satisfies Partial<GameState>

/** Two guests who are up in their rooms at so many minutes, with nobody new to come. */
export const inn = (
  minutes: number,
  change: Partial<Guest> = {},
  players?: Parameters<typeof morning>[0] & object,
): GameState => ({
  ...morning({
    ...{ rooms: ROOMS, ...players, minutes },
    change: { decided: Math.floor(minutes / DAY), ...change },
  }),
  ...{ ...NOBODY_COMES, ...ALL_REPAIRED, ...OPEN },
})

/** So tired that they go to sleep in the next step. */
export const sleepy = (minutes: number): Pick<Guest, "tired"> => ({
  tired: {
    ...{ level: CONFIG.tiredness.bedFrom, at: Math.floor(minutes) },
    ...{ isFalling: false, rises: 60, falls: 170 },
  },
})

/** The evening on which both are about to go to sleep. */
export const evening = (change: Partial<Guest> = {}): GameState => {
  const minutes = EVENING * DAY + 22 * HOUR
  return inn(minutes, { ...sleepy(minutes), ...change })
}

/** One of them is up in the morning, and waits for what they ordered. */
export const waiting = (
  breakfast: NonNullable<Guest["breakfast"]>,
  minutes: number,
  players?: Parameters<typeof morning>[0] & object,
): GameState =>
  withGuest(inn(minutes, { decided: MORNING }, players), EATER, { breakfast })

export const step = (
  state: GameState,
  inputs: Inputs = {},
  config = HUNGRY,
): GameState => {
  const next = frozenTick(world, state, inputs, config)
  expect(stateOf(next, world)).toBe(next)
  return next
}

export const eaterIn = (state: GameState) => guestOf(state, EATER)

export const KITCHEN = world.kitchen!

/** Where somebody stands right in front of a piece of the kitchen, or behind it if that is along the front. */
export const by = (kind: KitchenPiece): Place => {
  const { furniture, floors } = world.rooms[KITCHEN]
  const piece = furniture.find((each) => each.kind === kind)!
  const [floor] = floors
  const off = CONFIG.playerHalfSize + 1
  // Clear of the walls at both ends
  const x = Math.min(
    Math.max(piece.x + piece.width / 2, floor.x + off),
    floor.x + floor.width - off,
  )
  // It is along the front.
  if (piece.y > floor.y + floor.height / 2) return { x, y: piece.y - off }
  return {
    x,
    y: piece.y + piece.height + off,
  }
}

/** A morning in the kitchen, with nobody waiting for anything. */
export const inKitchen = (
  players: Readonly<Record<string, Place>>,
): GameState => inn(MORNING * DAY + 7 * HOUR, {}, { players })
