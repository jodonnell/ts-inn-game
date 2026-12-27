import { STEPS_PER_SECOND } from "./pace"
import { randomBelow, seedRandom } from "./random"

/* When lightning strikes in a storm, and how far off, by numbers that its seed draws. */

type Pace = Readonly<{ stepsPerSecond: number }>
const PACE: Pace = { stepsPerSecond: STEPS_PER_SECOND }

/** A flash of lightning, and the thunder that follows it. */
export type Strike = Readonly<{
  /** Of play, or of whatever else is counted where it strikes. */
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
  { stepsPerSecond }: Pace = PACE,
): number => {
  const { nearest, furthest } = THUNDER_SECONDS
  const seconds = thunderAfter / stepsPerSecond
  const far = (seconds - nearest) / (furthest - nearest)
  return 1 - Math.min(1, Math.max(0, far))
}

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** Every strike of one storm, in order, given how strong it is at each step. */
export const strikesIn = (
  strengthAt: (step: number) => number,
  { from, until }: Readonly<{ from: number; until: number }>,
  { first, seed }: Readonly<{ first: readonly Strike[]; seed: number }>,
  { stepsPerSecond }: Pace = PACE,
): readonly Strike[] => {
  let random = seedRandom(seed)
  /** Anything from 0 to 1. */
  const chance = () => {
    const drawn = randomBelow(random, 1001)
    random = drawn.random
    return drawn.value / 1000
  }
  const inSteps = (seconds: number) => Math.round(seconds * stepsPerSecond)
  const nextAfter = (step: number): Strike => {
    const { least, most } = GAP_SECONDS
    const calm = 1 - strengthAt(step)
    const gap = mix(least, most, chance()) * mix(1, CALMER, calm)
    const { nearest, furthest } = THUNDER_SECONDS
    // At first from anywhere, and at the end only from the further half.
    const far = mix(chance(), (1 + chance()) / 2, calm)
    return {
      step: step + inSteps(gap),
      thunderAfter: inSteps(mix(nearest, furthest, far)),
    }
  }
  const strikes = [...first]
  let next = nextAfter(first.at(-1)?.step ?? from)
  while (next.step < until) {
    strikes.push(next)
    next = nextAfter(next.step)
  }
  return strikes.filter(({ step }) => strengthAt(step) > WEAKEST)
}
