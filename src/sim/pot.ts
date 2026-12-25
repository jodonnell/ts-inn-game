import type { Config } from "./config"
import type { FixtureState } from "./state"

/*
 * What is in the coffee machine. Once coffee is made there are so many cups in it, for
 * whoever takes them: see coffee.ts for guests, and cups.ts for players. With the last one
 * it is empty, and somebody has to make more.
 */

/** An empty machine, as at first and every morning. */
export const EMPTY: FixtureState = { done: false, work: 0 }

const withLeft = (cups: number): FixtureState =>
  cups > 0 ? { done: true, work: 0, cups } : EMPTY

/** The machine once coffee is made. */
export const freshPot = ({ coffee }: Config): FixtureState =>
  withLeft(coffee.holds)

/** The same with a cup less, of a machine that has any. */
export const withCupTaken = ({ cups = 0 }: FixtureState): FixtureState =>
  withLeft(cups - 1)

/** And with a cup poured back, for which there is no room in a full one. */
export const withCupBack = (
  { cups = 0 }: FixtureState,
  { coffee }: Config,
): FixtureState => withLeft(Math.min(cups + 1, coffee.holds))
