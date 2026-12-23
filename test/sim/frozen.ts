import { expect } from "vitest"
import type { Config } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"

/** What is frozen with everything in it, as most of a game is from step to step. */
const frozen = new WeakSet<object>()

/** Freezes a value and everything in it, so that writing to it throws. */
export const deepFreeze = <T>(value: T): T => {
  if (typeof value === "object" && value !== null && !frozen.has(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
    frozen.add(value)
  }
  return value
}

/**
 * Runs one step as `tick` does, and fails if the step writes to anything it was
 * given, or if its result isn't plain JSON data. Use it to test every rule.
 */
export const frozenTick = (
  world: World,
  state: GameState,
  inputs: Inputs = {},
  config?: Config,
): GameState => {
  const next = tick(
    deepFreeze(world),
    deepFreeze(state),
    deepFreeze(inputs),
    deepFreeze(config),
  )
  expect(JSON.parse(JSON.stringify(next))).toStrictEqual(next)
  return next
}
