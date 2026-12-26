import { minutesAt, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import type { GameState } from "./state"

/*
 * The storm that is still going when the game opens, lasts the whole first day
 * and clears in the night after it, and the rain planned for later days. Everything about it
 * follows from the step of play alone (see `playStepAt`), so it is the same on every
 * screen without anything being sent. During the opening scene the storm is at its
 * worst, with lightning from scene.ts. Only a storm that is an event of a later day is in
 * the state, so whoever asks how hard it rains asks `rainIn`.
 */

/** Some hours of rain on a later day, by minutes after the game's first midnight. */
export type Spell = Readonly<{
  /** It begins then, and is as strong as it gets from `full` on. */
  from: number
  full: number
  /** It gets weaker from then on, until it is over. */
  clearsFrom: number
  over: number
  /** How strong it gets: over 0, and up to 1, as the storm of the first day. */
  strength: number
  /** There is lightning in it too, with a whole number that all its chance comes from. */
  lightning?: Readonly<{ seed: number }>
  /**
   * It puts the power out from then on, once nothing else is wrong, and by then even if
   * something is: see weather.ts.
   */
  powerOut?: Readonly<{ from: number; by: number }>
}>

/** From 0 to 1, slowly at both ends. */
const eased = (part: number) => {
  const share = Math.min(1, Math.max(0, part))
  return share * share * (3 - 2 * share)
}

const strengthIn = (
  { from, full, clearsFrom, over, strength }: Spell,
  now: number,
) =>
  strength *
  eased((now - from) / (full - from)) *
  eased((over - now) / (over - clearsFrom))

/**
 * How strong the storm or the rain is, up to 1: in all of the first day, and 0 while
 * there is none. The step may be between two steps.
 */
export const stormStrengthAt = (
  step: number,
  config: Config = CONFIG,
): number => {
  const { clearsFrom, over } = config.storm
  const now = minutesAt(step, config)
  return Math.max(
    eased((over - now) / (over - clearsFrom)),
    ...config.weather.map((spell) => strengthIn(spell, now)),
  )
}

type Stormy = Pick<GameState, "stormIn">

/**
 * Whether it storms on a day on which nobody goes out for that, but to work, at a time in
 * minutes since the game's first midnight: see stormIn.ts.
 */
export const isStormedIn = ({ stormIn }: Stormy, now: number): boolean =>
  stormIn !== null && now >= stormIn.from && now < stormIn.until

/**
 * How hard it rains in a state after some steps of play, from 0 to 1 as in the storm: also
 * in one that lasts all day, which has no lightning. The step may be between two steps.
 */
export const rainIn = (
  { stormIn }: Stormy,
  step: number,
  config: Config = CONFIG,
): number => {
  const planned = stormStrengthAt(step, config)
  if (!stormIn) return planned
  const now = minutesAt(step, config)
  const { from, until } = stormIn
  return Math.max(
    planned,
    eased(Math.min(now - from, until - now) / config.stormIn.fades),
  )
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

/** Every strike of one storm, in order, given how strong it is at each step. */
const strikesIn = (
  strengthAt: (step: number) => number,
  { from, until }: Readonly<{ from: number; until: number }>,
  { first, seed }: Readonly<{ first: readonly Strike[]; seed: number }>,
  { stepsPerSecond }: Config,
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

/**
 * Every strike there is, in order: of the storm, and then of later days. The same
 * ones come in every game: the state keeps no seed that stays as it is for a whole game.
 */
export const strikesOf = (config: Config = CONFIG): readonly Strike[] => {
  const { firstStrikes: first, seed, over } = config.storm
  const stepAt = (minute: number) =>
    stepsIn(minute - config.startMinute, config)
  const ofStorm = strikesIn(
    (step) => stormStrengthAt(step, config),
    { from: 0, until: stepAt(over) },
    ...([{ first, seed }, config] as const),
  )
  const later = config.weather.flatMap((spell) =>
    spell.lightning
      ? strikesIn(
          (step) => strengthIn(spell, minutesAt(step, config)),
          { from: stepAt(spell.from), until: stepAt(spell.over) },
          ...([{ first: [], ...spell.lightning }, config] as const),
        )
      : [],
  )
  return [...ofStorm, ...later]
}
