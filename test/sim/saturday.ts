import { wayToBed } from "@/src/sim/beds"
import { dayOf, minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"
import { asleepSince } from "./tired"
import { dusted } from "../dusted"
import { allDone } from "./allDone"

/*
 * The inn on Saturday, a morning on which nearly everybody checks out, without
 * playing all of Friday first.
 */

export const HOUR = 60
export const DAY = 24 * HOUR
/** The one the walk-in gets. */
export const FREE = "room-5"

/** So many minutes since the game's first midnight. */
export const minutesOf = (state: GameState) =>
  minutesAt(playStepAt(state), CONFIG)
/** The state as it would be at so many minutes since then. */
export const at = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.playFrom! + stepsIn(minutes - CONFIG.startMinute, CONFIG),
})

/** Nobody new comes in on any day, or phones to: for tests of those who are there. */
export const NOBODY_COMES = {
  // As if it had been drawn already who does, for longer than any test goes on
  arrivals: { day: 1000, came: 0, due: [] },
  bookings: { random: 1, day: 1000 },
} as const satisfies Partial<GameState>

/**
 * The config of a game in which players can be up all night: for tests of what goes on then.
 * Otherwise they fall asleep where they are: see onTheFloor.test.ts.
 */
export const UP_ALL_NIGHT: Config = {
  ...CONFIG,
  bedtime: {
    ...CONFIG.bedtime,
    falls: { ...CONFIG.bedtime.falls, at: 2 * DAY },
  },
}

/** Nothing goes wrong by chance on any later day: see troubles.ts. */
export const NO_TROUBLE = {
  troubles: { random: 0, day: 1000, due: [], seen: [] },
} as const satisfies Partial<GameState>

/** The same as if that were drawn for its own day alone, for others to take the state. */
export const drawnToday = (state: GameState): GameState => {
  const day = dayOf(minutesOf(state), CONFIG)
  return { ...state, troubles: { ...state.troubles, day } }
}

/** The config of a game in which no story of many days begins. */
export const NO_STORIES: Config = {
  ...CONFIG,
  stories: { ...CONFIG.stories, mostOpen: 0 },
}

/**
 * The config of a game in which no later day brings anything, for tests of long stays, and
 * players can be up all night. Unlike a state with NO_TROUBLE, each state of it is one that
 * others take.
 */
export const QUIET_DAYS: Config = {
  ...NO_STORIES,
  bedtime: UP_ALL_NIGHT.bedtime,
  troubles: { ...CONFIG.troubles, some: 0 },
}

/** All that goes wrong late on the first day is long over: see pileUp.ts. */
export const PILE_UP_OVER = {
  pileUp: -DAY * CONFIG.stepsPerSecond,
} as const satisfies Partial<GameState>

/** The storm has been in all rooms that it gets into, and each has been repaired since. */
export const ALL_REPAIRED = {
  stormHit: Object.fromEntries(
    Object.entries(innWorld.guestRooms).flatMap(([room, { closesOn }]) =>
      closesOn === undefined ? [] : [[room, 0]],
    ),
  ),
} as const satisfies Partial<GameState>

type Options = Readonly<{ seed?: number; players?: readonly string[] }>

/** The guest as one who doesn't check out before Saturday. */
export const stayingFriday = (guest: Guest): Guest => {
  const checksOut = Math.max(guest.checksOut, 1)
  const alarm = guest.alarm! + (checksOut - guest.checksOut) * DAY
  return { ...guest, checksOut, alarm }
}

/**
 * Friday night, with everybody asleep, the walk-in too, and all done: nothing to
 * clean, and the mouse gone. The inn is full: those who would have checked out on
 * Friday stay for a night more here, and nobody new has come. The players are still up.
 */
export const fridayNight = (
  world: World,
  { seed = 1, players = ["ann"] }: Options = {},
): GameState => {
  const game = createGame(world, { seed, players })
  const settle = (each: Guest): Guest => {
    const guest = { ...stayingFriday(each), ...asleepSince(DAY) }
    if (guest.wasHere) return guest
    const spot = world.guestRooms[FREE].guestDestination
    const bed = wayToBed(world, game.doors, FREE, spot, CONFIG)!
    return {
      ...{ ...guest, plan: "stay", doing: "sleeping", room: FREE },
      ...{ place: bed.down, waited: 0, wet: false },
    }
  }
  const guests = game.guests.map(settle)
  const { id } = guests.find(({ wasHere }) => !wasHere)!
  const settled: GameState = {
    ...{ ...game, guests, mud: [], ...NOBODY_COMES, ...dusted(world) },
    keys: { ...game.keys, [FREE]: { kind: "guest", id } },
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fixtures: allDone(game.fixtures),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((each) => [each, { kind: "putAway" }]),
    ),
  }
  return tick(world, at(settled, DAY + 5), {}, UP_ALL_NIGHT)
}

/** Every state from one until something is so, and at most until a time. */
export const until = (
  world: World,
  start: GameState,
  isSo: (state: GameState) => boolean,
  {
    inputs = () => ({}),
    latest = DAY + 13 * HOUR,
    // Of what goes wrong by chance on later days, others tell.
    config = QUIET_DAYS,
  }: Readonly<{
    inputs?: (state: GameState) => Inputs
    latest?: number
    config?: Config
  }> = {},
): GameState[] => {
  const states = [start]
  for (let state = start; !isSo(state); states.push(state)) {
    if (minutesOf(state) >= latest) throw new Error("It never came to that")
    state = tick(world, state, inputs(state), config)
  }
  return states
}
