import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { morning } from "./downstairs"
import { HOUR } from "./saturday"

/*
 * Guests who would like a cup of coffee, and what is in the machine.
 */

const { coffee } = CONFIG
export const MACHINE = world.coffee!.machine

export const dyingForOne = (minutes: number): Pick<Guest, "craving"> => ({
  craving: { level: coffee.full, at: minutes, rises: coffee.rises.from },
})

/** The game with so many cups in the machine. */
export const withCups = (state: GameState, cups: number): GameState => ({
  ...state,
  fixtures: {
    ...state.fixtures,
    [MACHINE]: {
      ...{ done: cups > 0, work: 0 },
      ...(cups > 0 && cups < coffee.cups && { used: coffee.cups - cups }),
    },
  },
})
export const cupsIn = ({ fixtures }: GameState) => {
  const { done, used = 0 } = fixtures[MACHINE]
  return done ? coffee.cups - used : 0
}

type Start = NonNullable<Parameters<typeof morning>[0]>

/** Somebody up in their room who would like a coffee, with so many cups in it. */
export const wanting = (
  cups = coffee.cups,
  { minutes = 10 * HOUR, change, ...rest }: Start = {},
): GameState =>
  withCups(
    morning({
      ...{ minutes, ...rest },
      change: { ...dyingForOne(minutes), ...change },
    }),
    cups,
  )
