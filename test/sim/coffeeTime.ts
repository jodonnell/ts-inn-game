import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { morning } from "./downstairs"
import { HOUR } from "./saturday"

/*
 * Guests who would like a cup of coffee, and the machine it comes from.
 */

const { coffee } = CONFIG
export const MACHINE = world.coffee!.machine

export const dyingForOne = (minutes: number): Pick<Guest, "craving"> => ({
  craving: { level: coffee.full, at: minutes, rises: coffee.rises.from },
})

/** The game with so many cups of coffee in the machine: as many as it holds, or none. */
export const withCups = (state: GameState, cups: number): GameState => ({
  ...state,
  fixtures: {
    ...state.fixtures,
    [MACHINE]: cups > 0 ? { done: true, work: 0, cups } : EMPTY,
  },
})
const EMPTY = { done: false, work: 0 }
/** The game with coffee just made, or an empty machine. */
export const withCoffee = (state: GameState, isMade = true): GameState =>
  withCups(state, isMade ? coffee.holds : 0)
export const isMade = ({ fixtures }: GameState) => fixtures[MACHINE].done
export const cupsIn = ({ fixtures }: GameState) => fixtures[MACHINE].cups ?? 0

type Start = NonNullable<Parameters<typeof morning>[0]>

/** Somebody up in their room who would like a coffee, made or not. */
export const wanting = (
  isThere = true,
  { minutes = 10 * HOUR, change, ...rest }: Start = {},
): GameState =>
  withCoffee(
    morning({
      ...{ minutes, ...rest },
      change: { ...dyingForOne(minutes), ...change },
    }),
    isThere,
  )
