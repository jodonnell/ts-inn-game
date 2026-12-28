import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { SURGE, surgeAt } from "@/src/shared/sim/surge"
import { lerp, smooth } from "./easing"

/*
 * How the light swells with a surge, wherever it is seen: what color it has is up to each side.
 * When one comes is up to the rules.
 */

/** How far it has come as it is told of, and just before it is there. */
const COMES = { from: 0.15, to: 0.45 }
/** How long the first of it takes to be seen, and all of it to come and to go, in seconds. */
const TAKES = { first: 2, full: 1.5, goes: 3 }
/** It goes up and down once in so many seconds, by so much. Never faster: that can make people ill. */
const WAVES = { every: 2.6, by: 0.3 }

const seconds = (gone: number, steps: number) =>
  (gone * steps) / STEPS_PER_SECOND

/** How strong its light is at a time in minutes since the first midnight, from 0 to 1. */
export const swellOf = (
  weather: Parameters<typeof surgeAt>[0],
  now: number,
  isCalm: boolean,
): number => {
  const { is, gone } = surgeAt(weather, now)
  if (is === "none") return 0
  const { from, to } = COMES
  const since = seconds(gone, is === "warns" ? SURGE.warns : SURGE.lasts)
  const left = seconds(1 - gone, SURGE.lasts)
  const strength =
    is === "warns"
      ? lerp(from, to, gone) * smooth(since / TAKES.first)
      : lerp(to, 1, smooth(since / TAKES.full)) * smooth(left / TAKES.goes)
  if (isCalm) return strength
  // Both parts have the same waves, which go on from one into the other.
  const at = is === "warns" ? since - SURGE.warns / STEPS_PER_SECOND : since
  const wave = 0.5 - 0.5 * Math.cos((2 * Math.PI * at) / WAVES.every)
  return strength * (1 - WAVES.by * wave)
}
