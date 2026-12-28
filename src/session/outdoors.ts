import type { GameState } from "@/src/sim/state"
import { clockAt } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"
import { rainIn } from "@/src/sim/storm"

/*
 * What is heard outdoors when it doesn't rain: air at any time, birds by day and
 * crickets at night. Like the rain, it follows from the step of play alone, so
 * players hear the same birds and nothing is kept in the state. All of it is as
 * loud as in the street, from 0 to 1.
 */

/**
 * The calls in assets/sfx/birds.wav, that scripts/make-birds.mjs makes: at how
 * many milliseconds each starts, and how long it is.
 */
export const CALLS = Array.from({ length: 8 }, (_, i) => ({
  at: i * 1000,
  length: 950,
}))

/** One call of a bird: when, which of them, and how. */
type Bird = Readonly<{
  step: number
  syllable: number
  /** Each bird has its own, as a share of the usual. */
  pitch: number
  /** The further off, the softer. */
  loudness: number
}>

/** In so many seconds comes one bird, at any moment of them, or none. */
const BIRD_SECONDS = 4
const NONE_ONE_IN = 4
/** With less day than this birds don't sing. */
const LEAST_DAY = 0.1
/** In rain that is stronger than this, as in rainIn, they don't either. */
const TOO_WET = 0.5

/** How long each breeze takes to come and go: together they never repeat. */
const BREEZE_SECONDS = [23, 37, 61]
/** The least that is left of the air between two of them. */
const LULL = 0.6

/** How much of a breeze there is: slowly up and down between a lull and 1. */
const breezeAt = (step: number, { stepsPerSecond }: Config) => {
  const seconds = step / stepsPerSecond
  const sum = BREEZE_SECONDS.reduce(
    (total, each) => total + Math.sin((2 * Math.PI * seconds) / each),
    0,
  )
  return LULL + ((1 - LULL) * (1 + sum / BREEZE_SECONDS.length)) / 2
}

type Stormy = Pick<GameState, "stormIn" | "weather">

/** How loud what goes on by itself is, after some steps of play, if it snows so hard. */
export const outdoorsAt = (
  state: Stormy,
  step: number,
  config: Config = CONFIG,
  snow = 0,
): Readonly<{ air: number; crickets: number; birds: number }> => {
  const rain = rainIn(state, step, config)
  const dry = 1 - rain
  const { night } = clockAt(step, config)
  return {
    air: dry * breezeAt(step, config),
    // They have better things to do in the snow.
    crickets: dry * night * (1 - snow),
    birds: rain > TOO_WET ? 0 : dry * (1 - night),
  }
}

/** The bird of one of the stretches that a day is cut into, if any calls then. */
const birdIn = (
  state: Stormy,
  stretch: number,
  config: Config,
): Bird | null => {
  let random = seedRandom(stretch)
  const below = (max: number) => {
    const drawn = randomBelow(random, max)
    random = drawn.random
    return drawn.value
  }
  if (below(NONE_ONE_IN) === 0) return null
  const steps = BIRD_SECONDS * config.stepsPerSecond
  const step = stretch * steps + below(steps)
  const day = outdoorsAt(state, step, config).birds
  if (day < LEAST_DAY) return null
  return {
    step,
    syllable: below(CALLS.length),
    pitch: 0.88 + below(25) / 100,
    loudness: day * (0.3 + below(71) / 100),
  }
}

/** The last bird that called after one step of play and by another, if any did. */
export const birdBetween = (
  state: Stormy,
  after: number,
  by: number,
  config: Config = CONFIG,
): Bird | null => {
  const last = Math.floor(by / (BIRD_SECONDS * config.stepsPerSecond))
  for (const stretch of [last, last - 1]) {
    const bird = birdIn(state, stretch, config)
    if (bird && bird.step > after && bird.step <= by) return bird
  }
  return null
}
