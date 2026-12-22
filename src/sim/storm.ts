import { minutesAt } from "./clock"
import { CONFIG, type Config } from "./config"
import { randomBelow, seedRandom } from "./random"

/*
 * The storm that is still going when the game opens, lasts the whole first day
 * and clears in the night after it. Everything about it follows from the step of
 * play alone (see `playStepAt`), so it is the same on every screen without
 * anything being sent. During the opening scene it is at its worst, with
 * lightning from scene.ts.
 */

/**
 * How strong the storm is: 1 at first, and 0 from when it is over. The step may
 * be between two steps.
 */
export const stormStrengthAt = (
  step: number,
  config: Config = CONFIG,
): number => {
  const { clearsFrom, over } = config.storm
  const left = (over - minutesAt(step, config)) / (over - clearsFrom)
  const share = Math.min(1, Math.max(0, left))
  return share * share * (3 - 2 * share)
}

/** A flash of lightning, and the thunder that follows it. */
export type Strike = Readonly<{
  /** Of play, or of the opening scene for one of its own. */
  step: number
  /** How many steps later its thunder is heard: the further off, the more. */
  thunderAfter: number
}>

/** How long thunder takes from the nearest and the furthest strikes. */
const THUNDER_SECONDS = { nearest: 0.6, furthest: 4 }
/** Between two strikes while the storm is at its worst. */
const GAP_SECONDS = { least: 12, most: 26 }
/** This much longer it can be as the storm ends. */
const CALMER = 2.5
/** A storm weaker than this has no more lightning. */
const WEAKEST = 0.1

/** How near a strike is: 1 right outside, and 0 far away. */
export const nearnessOf = (
  { thunderAfter }: Strike,
  { stepsPerSecond }: Config = CONFIG,
): number => {
  const { nearest, furthest } = THUNDER_SECONDS
  const seconds = thunderAfter / stepsPerSecond
  const far = (seconds - nearest) / (furthest - nearest)
  return 1 - Math.min(1, Math.max(0, far))
}

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/**
 * Every strike of the storm, in order. The same storm comes in every game: the
 * state keeps no seed that stays as it is for a whole game.
 */
export const strikesOf = (config: Config = CONFIG): readonly Strike[] => {
  const { firstStrikes, seed } = config.storm
  const strengthOf = ({ step }: Strike) => stormStrengthAt(step, config)
  let random = seedRandom(seed)
  /** Anything from 0 to 1. */
  const chance = () => {
    const drawn = randomBelow(random, 1001)
    random = drawn.random
    return drawn.value / 1000
  }
  const inSteps = (seconds: number) =>
    Math.round(seconds * config.stepsPerSecond)
  const nextAfter = (step: number): Strike => {
    const { least, most } = GAP_SECONDS
    const calm = 1 - stormStrengthAt(step, config)
    const gap = mix(least, most, chance()) * mix(1, CALMER, calm)
    const { nearest, furthest } = THUNDER_SECONDS
    // At first from anywhere, and at the end only from the further half.
    const far = mix(chance(), (1 + chance()) / 2, calm)
    return {
      step: step + inSteps(gap),
      thunderAfter: inSteps(mix(nearest, furthest, far)),
    }
  }
  const strikes = [...firstStrikes]
  let next = nextAfter(firstStrikes.at(-1)?.step ?? 0)
  while (strengthOf(next) > WEAKEST) {
    strikes.push(next)
    next = nextAfter(next.step)
  }
  return strikes.filter((strike) => strengthOf(strike) > WEAKEST)
}
