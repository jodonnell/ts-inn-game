import { headDown } from "@/src/sim/cheese"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { by, EATER, EVENING, inn, KITCHEN, MORNING } from "./breakfastTime"
import { DAY, HOUR } from "./saturday"
import { withGuest } from "./states"
import { asleepSince, fitting, outOfBed } from "./tired"

/*
 * A late evening in an inn with a kitchen, in which a guest goes down to it, and the morning
 * after.
 */

export const LATE = EVENING * DAY + 22 * HOUR
export const EARLY = MORNING * DAY + CONFIG.bedtime.wakeAt

export const order = (what: "toast" | "eggs" | "both") => ({
  breakfast: { what, by: MORNING * DAY + 8 * HOUR },
})

/** Where the stores are. */
export const cabinet = world.rooms[KITCHEN].furniture.find(
  ({ kind }) => kind === "cabinet",
)!

/** Two guests in their beds, or as `change` says, and the players somewhere in the inn. */
export const lateNight = (
  change: Partial<Guest> = {},
  players: Readonly<Record<string, Place>> = { ann: world.desk },
): GameState =>
  inn(
    LATE,
    { ...asleepSince(LATE - HOUR), checksOut: 9, ...change },
    { players },
  )

/** One of the two is up in the kitchen, and has eaten for so many steps. */
export const eating = (
  steps = 0,
  change: Partial<Guest> = {},
  players: Readonly<Record<string, Place>> = { ann: by("sink") },
): GameState => {
  const night = lateNight({}, players)
  // Both are up.
  const guests = night.guests.map((guest) =>
    fitting({ ...outOfBed(guest), doing: "reading" as const }),
  )
  const state = { ...night, guests }
  const place = {
    x: cabinet.x - CONFIG.playerHalfSize - 1,
    y: cabinet.y + cabinet.height - CONFIG.playerHalfSize - 1,
  }
  const {
    doing: _,
    busyUntil: __,
    ...up
  } = state.guests.find(({ id }) => id === EATER)!
  void [_, __]
  const guest: Guest = {
    ...{ ...up, place, plan: "potter", pottersTo: place },
    cheese: { does: "eats", since: state.step - steps },
    ...change,
  }
  return {
    ...state,
    guests: state.guests.map((each) => (each.id === EATER ? guest : each)),
  }
}

/** One of the two is up in their room, and has eaten in the night. */
export const theMorning = (
  change: Partial<Guest> = {},
  players?: Parameters<typeof inn>[2],
): GameState =>
  withGuest(inn(MORNING * DAY + 7 * HOUR, {}, players), EATER, {
    cheese: { does: "ate", since: 0 },
    ...change,
  })

export const sent = (state: GameState): GameState =>
  headDown(world, state, CONFIG)
