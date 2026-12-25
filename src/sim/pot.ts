import type { Config } from "./config"
import type { FixtureState, GameState, Maid } from "./state"
import { hasUpgrade } from "./upgrades"
import type { World } from "./world"

/*
 * What is in the coffee machine. Once coffee is made there are so many cups in it, for
 * whoever takes them: see coffee.ts for guests, and cups.ts for players. With the last one
 * it is empty, and somebody has to make more. A bigger one can be bought: see shop.ts. It
 * holds more from the next time on that coffee is made.
 */

/** An empty machine, as at first and every morning. */
export const EMPTY: FixtureState = { done: false, work: 0 }

type Owned = Pick<GameState, "innOwns">

/** How many cups the machine holds: as many as the best that the inn has. */
export const cupsHeld = (state: Owned, { coffee, innShop }: Config): number =>
  hasUpgrade(state, "bigCoffeeMachine")
    ? innShop.bigCoffeeMachine.holds
    : coffee.holds

const withLeft = (cups: number): FixtureState =>
  cups > 0 ? { done: true, work: 0, cups } : EMPTY

/** The machine once coffee is made. */
export const freshPot = (state: Owned, config: Config): FixtureState =>
  withLeft(cupsHeld(state, config))

/** The same with a cup less, of a machine that has any. */
export const withCupTaken = ({ cups = 0 }: FixtureState): FixtureState =>
  withLeft(cups - 1)

/** Whether Sally is at the machine for a cup: see pickMeUp.ts. */
export const isAtCoffee = (
  { coffee }: World,
  { busy }: NonNullable<Maid["here"]>,
): boolean => coffee !== undefined && busy?.id === coffee.machine

/** And with a cup poured back, for which there is no room in a full one. */
export const withCupBack = (
  { cups = 0 }: FixtureState,
  state: Owned,
  config: Config,
): FixtureState => withLeft(Math.min(cups + 1, cupsHeld(state, config)))
