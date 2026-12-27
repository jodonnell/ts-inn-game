import { playStepAt } from "./clock"
import type { Config } from "./config"
import { cutSince, isOutOfFuel, isPulled } from "./power"
import { numberIn, seedRandom } from "@/src/shared/sim/random"
import type { GameState } from "./state"
import type { Strike } from "@/src/shared/sim/lightning"

/*
 * The lightning of play. While the power is out it isn't the storm's own, which can be long
 * in coming: one strike puts the power out, and others follow each other for as long as
 * that lasts, for people to see their way by. They follow from when it went out alone, so
 * they are the same on every screen.
 */

type Now = Pick<GameState, "step" | "playFrom" | "power">

/** How long one flash has to itself, so that they never flicker. */
const APART_SECONDS = 1

/** Seconds from the strike that puts the power out to the next, and between others. */
const NEXT = { first: { from: 5, to: 6.5 }, later: { from: 5, to: 8 } }
/** The thunder of the rest, in seconds. That of the first, right outside, is at once. */
const THUNDER = {
  near: { from: 0.6, to: 1.4 },
  far: { from: 2, to: 3.8 },
}

/** Those that have struck since the power went out, by now. */
export const cutStrikes = (state: Now, config: Config): readonly Strike[] => {
  const out = cutSince(state.power)
  if (out === undefined || isPulled(state) || isOutOfFuel(state)) return []
  let random = seedRandom(out)
  const drawn = ({ from, to }: Readonly<{ from: number; to: number }>) => {
    const inSteps = (seconds: number) =>
      Math.round(seconds * config.stepsPerSecond)
    const next = numberIn({ from: inSteps(from), to: inSteps(to) + 1 }, random)
    random = next.random
    return next.value
  }
  const { playFrom } = state
  const by = playStepAt(state)
  const strikes: Strike[] = []
  let step = playStepAt({ step: out, playFrom })
  while (step <= by) {
    const isFirst = strikes.length === 0
    // Every other one is near.
    const { near, far } = THUNDER
    const thunderAfter = isFirst
      ? 0
      : drawn(strikes.length % 2 === 0 ? near : far)
    strikes.push({ step, thunderAfter })
    step += drawn(isFirst ? NEXT.first : NEXT.later)
  }
  return strikes
}

/** All that has struck and will, given what the storm has of its own. */
export const strikesWith = (
  ofStorm: readonly Strike[],
  state: Now,
  config: Config,
): readonly Strike[] => {
  const { power, playFrom } = state
  // Without fuel the lights may be out for days, whatever the storm does meanwhile.
  if (power === null || isOutOfFuel(state)) return ofStorm
  const apart = APART_SECONDS * config.stepsPerSecond
  if ("back" in power) {
    const from = playStepAt({ step: power.back, playFrom }) + apart
    return ofStorm.filter(({ step }) => step >= from)
  }
  const until = playStepAt({ step: power.out, playFrom }) - apart
  return [
    ...ofStorm.filter(({ step }) => step <= until),
    ...cutStrikes(state, config),
  ]
}
