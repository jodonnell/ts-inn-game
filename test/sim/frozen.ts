import { expect } from "vitest"
import type { Config } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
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

/** What is only plain JSON data, with everything in it, and is frozen so that it stays so. */
const plain = new WeakSet<object>()

const isPlainNumber = (value: number) =>
  Number.isFinite(value) && !Object.is(value, -0)

/** Whether everything in it is by a key that JSON has too. */
const hasPlainKeys = (value: object) => {
  if (Object.getOwnPropertySymbols(value).length > 0) return false
  if (!Array.isArray(value))
    return Object.getPrototypeOf(value) === Object.prototype
  return (
    Object.getPrototypeOf(value) === Array.prototype &&
    Object.keys(value).length === value.length &&
    // A gap is as good as that.
    !value.includes(undefined)
  )
}

/**
 * Whether data would be the very same after it has been JSON, as what is saved and sent to
 * others is. What is so is frozen, and never looked at again: most of a game stays the same
 * from step to step, and to make JSON of all of it takes longer than the step itself.
 */
export const isPlainData = (value: unknown): boolean => {
  if (typeof value === "number") return isPlainNumber(value)
  if (typeof value !== "object")
    return typeof value === "string" || typeof value === "boolean"
  if (value === null || plain.has(value)) return true
  if (!hasPlainKeys(value) || !Object.values(value).every(isPlainData))
    return false
  Object.freeze(value)
  plain.add(value)
  frozen.add(value)
  return true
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
  // This says what isn't, and where.
  if (!isPlainData(next))
    expect(JSON.parse(JSON.stringify(next))).toStrictEqual(next)
  return next
}
