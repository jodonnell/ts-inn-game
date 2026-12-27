import { minutesAt, stepsIn } from "./clock"
import { CONFIG, type Config } from "./config"
import { strikesIn, type Strike } from "@/src/shared/sim/lightning"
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
