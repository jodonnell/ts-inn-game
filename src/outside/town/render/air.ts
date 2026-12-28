import { flashAt } from "@/src/shared/render/lightning"
import { swellOf } from "@/src/shared/render/surge"
import { nearnessOf, type Strike } from "@/src/shared/sim/lightning"
import {
  STEPS_PER_MINUTE,
  strikesAbout,
  weatherAt,
  type Weather,
} from "@/src/shared/sim/weather"

/*
 * What of the weather is seen and heard in the street. It is that of all there is, inside and
 * out, and times are those that it goes by: see weather.ts in src/shared.
 */

export type Air = Readonly<{
  /** How hard it rains, from 0 to 1. */
  rain: number
  /** How bright lightning is in the sky, from 0 to 1. */
  flash: number
  /** How strong the light of a surge is, from 0 to 1, if there is any: see render/surge.ts in shared. */
  surge?: number
}>

const DRY: Air = { rain: 0, flash: 0 }

/** `isCalm` is for who wants things to move less. */
export const airAt = (
  weather: Weather | undefined,
  now: number,
  isCalm: boolean,
  /** In place of that of the storm */
  strikes?: readonly Strike[],
): Air => {
  const swell = swellOf(weather, now, isCalm)
  const surge = swell > 0 && { surge: swell }
  const strength = weather ? weatherAt(weather, now).strength : 0
  if (!weather || strength === 0) return surge ? { ...DRY, ...surge } : DRY
  const step = now * STEPS_PER_MINUTE
  const { sky } = flashAt(strikes ?? strikesAbout(weather, now), step, isCalm)
  return { rain: strength, flash: sky, ...surge }
}

/** Thunder that was due longer ago than so many minutes isn't heard any more. */
const LATE = 2

/** The thunder that was due since the last time and by now: how near each was, from 0 to 1. */
export const thunderBetween = (
  weather: Weather | undefined,
  last: number,
  now: number,
  strikes?: readonly Strike[],
): readonly number[] => {
  if (!weather || now - last > LATE) return []
  const [after, by] = [last * STEPS_PER_MINUTE, now * STEPS_PER_MINUTE]
  return (strikes ?? strikesAbout(weather, now)).flatMap((strike) => {
    const at = strike.step + strike.thunderAfter
    return at > after && at <= by ? [nearnessOf(strike)] : []
  })
}
