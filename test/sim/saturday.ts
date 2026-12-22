import { wayToBed } from "@/src/sim/beds"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"

/*
 * The inn on Saturday, the first morning on which guests check out, without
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

type Options = Readonly<{ seed?: number; players?: readonly string[] }>

/**
 * Friday night, with everybody asleep, the walk-in too, and all done: nothing to
 * clean, and the leak fixed.
 */
export const fridayNight = (
  world: World,
  { seed = 1, players = ["ann"] }: Options = {},
): GameState => {
  const game = createGame(world, { seed, players })
  const settle = (guest: Guest): Guest => {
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
    ...{ ...game, guests, mud: [], report: null },
    keys: { ...game.keys, [FREE]: { kind: "guest", id } },
    leaks: Object.fromEntries(
      Object.keys(game.leaks).map((room) => [room, "fixed"]),
    ),
    fixtures: Object.fromEntries(
      Object.keys(game.fixtures).map((each) => [each, { done: true, work: 0 }]),
    ),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((each) => [each, { kind: "putAway" }]),
    ),
  }
  // They wake, and their next night is drawn, and then they sleep again.
  const awake = tick(world, at(settled, 12 * HOUR), {})
  return tick(world, at(awake, DAY + 5), {})
}

/** Every state from one until something is so, and at most until a time. */
export const until = (
  world: World,
  start: GameState,
  isSo: (state: GameState) => boolean,
  {
    inputs = () => ({}),
    latest = DAY + 13 * HOUR,
  }: Readonly<{
    inputs?: (state: GameState) => Inputs
    latest?: number
  }> = {},
): GameState[] => {
  const states = [start]
  for (let state = start; !isSo(state); states.push(state)) {
    if (minutesOf(state) >= latest) throw new Error("It never came to that")
    state = tick(world, state, inputs(state))
  }
  return states
}
