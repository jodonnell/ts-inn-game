import { Color } from "three"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { HOURS } from "@/src/shared/sim/hours"
import { DAY, MINUTES_PER_SECOND } from "@/src/outside/town/sim/hours"
import { cloudsIn } from "@/src/shared/render/clouds"
import type { Air } from "./air"

/*
 * The sky at each time of the day, by the clock of the inn. A day is sunny, with long shadows,
 * and in rain it is hazy, with light from all over and hardly a shadow. How hard it rains, and
 * lightning, are up to the weather: see air.ts.
 */

/** On a stroll without any hour it dawns from then on, and is as good as day then, in seconds. */
const STROLL = { from: 9 * 60, to: 14 * 60 }

/** Rain as hard as this takes as much of the light as is said below. */
const HARD = 0.85
/** What lightning adds: so much light, and this colour, by so much, to all that is far. */
const LIGHTNING = { light: 1.7, haze: new Color(0x9db0e0), share: 0.45 }

/** What a surge does: all that is far, and what comes from the sky, turns a pale green. */
const SURGING = {
  ...{ haze: new Color(0x9fd0a4), sky: new Color(0xa8f0b4) },
  ...{ far: 0.7, near: 0.6, light: 0.5, mist: 0.6, lamps: 0.45 },
}

/** What is as far between two times as their share says. */
type Mixed = Readonly<{
  sky: Color
  earth: Color
  light: number
  /** What shines from one side and makes the shadows: the moon or the sun. */
  moon: Color
  moonlight: number
  /** How hard those are, from 0 to 1. */
  shadows: number
  /** What mist and the far take their colour from, */
  haze: Color
  mist: number
  /** what of the sky is seen in all that is wet or polished, */
  mirrored: Color
  /** and in water, where there is a gap in the clouds. */
  gap: Color
  /** How bright the light of lamps is, of what it is at night, */
  lamps: number
  /** and how bright neon, bulbs and lit windows are themselves. */
  glow: number
  /** How long the picture is exposed, against how long at night. */
  exposure: number
  /** From 0 at night to 1 by day: how light it is where nobody looks. */
  day: number
}>

export type Sky = Mixed & Readonly<{ rain: number }>

/** And how much less of the moonlight there is as it rains. */
type Hour = Mixed & Readonly<{ clouded: number }>
type Colors = "sky" | "earth" | "moon" | "haze" | "mirrored" | "gap"

/** Of a dark blue sky, water shows less blue than there is. */
const gapIn = ({ r, g, b }: Color) => new Color(r * 1.9, g * 1.3, b * 0.6)
const LIT = { shadows: 1, lamps: 1, glow: 1, exposure: 1, day: 0 }

const NIGHT_HAZE = new Color(0x1b2a58)
const NIGHT: Hour = {
  ...{ sky: new Color(0x8a9cdc), earth: new Color(0x332d4e), light: 1.15 },
  ...{ moon: new Color(0xa9c0ff), moonlight: 1.5, clouded: 0.75 },
  ...{ haze: NIGHT_HAZE, mirrored: NIGHT_HAZE, gap: gapIn(NIGHT_HAZE) },
  ...{ mist: 1, ...LIT },
}
const DAWN_HAZE = NIGHT_HAZE.clone().lerp(new Color(0xb07f92), 0.8)
const DAWN: Hour = {
  ...{ sky: new Color(0xf0b8c0), earth: new Color(0x7a6480), light: 2.25 },
  ...{ moon: new Color(0xffd0a8), moonlight: 2, clouded: 0.75 },
  ...{ haze: DAWN_HAZE, mirrored: DAWN_HAZE, gap: gapIn(DAWN_HAZE) },
  ...{ mist: 1, ...LIT },
}
const MORNING: Hour = {
  ...{ sky: new Color(0xd6bcc0), earth: new Color(0x7c6c78), light: 2.4 },
  ...{ moon: new Color(0xffd8bc), moonlight: 0.9, clouded: 0.4 },
  ...{ haze: new Color(0x857580), mist: 1.4 },
  ...{ mirrored: new Color(0x544a58), gap: new Color(0x5e5258) },
  ...{ shadows: 0.6, lamps: 0.5, glow: 0.75, exposure: 1.3, day: 0.6 },
}
const MURKY: Hour = {
  ...{ sky: new Color(0xc4c9c0), earth: new Color(0x8a8478), light: 2.9 },
  ...{ moon: new Color(0xe8e0cc), moonlight: 0.5, clouded: 0.2 },
  ...{ haze: new Color(0x8f968f), mist: 1.25 },
  ...{ mirrored: new Color(0x5e655f), gap: new Color(0x70766f) },
  ...{ shadows: 0.4, lamps: 0.3, glow: 0.6, exposure: 1.65, day: 1 },
}
const DUSK: Hour = {
  ...{ sky: new Color(0xb894a4), earth: new Color(0x56485e), light: 1.8 },
  ...{ moon: new Color(0xffb48a), moonlight: 0.9, clouded: 0.4 },
  ...{ haze: new Color(0x5a4b66), mist: 1.1 },
  ...{ mirrored: new Color(0x453c58), gap: new Color(0x54464c) },
  ...{ shadows: 0.8, lamps: 0.7, glow: 0.85, exposure: 1.15, day: 0.4 },
}

const SUNRISE: Hour = {
  ...MORNING,
  ...{ sky: new Color(0xc6cbe6), earth: new Color(0x8c7668), light: 1.9 },
  ...{ moon: new Color(0xffc48c), moonlight: 1.7 },
  ...{ haze: new Color(0xa38d92), mist: 1 },
  ...{ mirrored: new Color(0x6b7390), gap: new Color(0x93858a) },
  ...{ shadows: 0.8, exposure: 1.45 },
}
const SUNNY: Hour = {
  ...{ sky: new Color(0xcfe0f6), earth: new Color(0xa8977c), light: 1.85 },
  ...{ moon: new Color(0xfff0d2), moonlight: 2.15, clouded: 0.4 },
  ...{ haze: new Color(0xa4bccb), mist: 0.4 },
  ...{ mirrored: new Color(0x5f86ab), gap: new Color(0x7097b8) },
  ...{ shadows: 0.85, lamps: 0.22, glow: 0.45, exposure: 2, day: 1 },
}
const GOLDEN: Hour = {
  ...{ sky: new Color(0xd0bcd0), earth: new Color(0x94745e), light: 1.8 },
  ...{ moon: new Color(0xffb266), moonlight: 2, clouded: 0.4 },
  ...{ haze: new Color(0xb4917f), mist: 0.7 },
  ...{ mirrored: new Color(0x7a6a86), gap: new Color(0x8f7262) },
  ...{ shadows: 0.9, lamps: 0.4, glow: 0.7, exposure: 1.65, day: 0.8 },
}

type Skies = readonly (readonly [minute: number, is: Hour])[]
/** What it is like at these minutes after midnight. In between it goes over from one to the next. */
const throughout = (day: Skies): Skies => [
  [HOURS.lightens, NIGHT],
  [HOURS.dawn, DAWN],
  ...day,
  [HOURS.dusk, DUSK],
  [HOURS.night, NIGHT],
  [HOURS.lightens + MINUTES_PER_DAY, NIGHT],
]
const SUNNY_DAY = throughout([
  [HOURS.morning, SUNRISE],
  [HOURS.day + 60, SUNNY],
  [HOURS.dims - 60, SUNNY],
  [HOURS.dims + 20, GOLDEN],
])
const CLOUDY_DAY = throughout([
  [HOURS.morning, MORNING],
  [HOURS.day, MURKY],
  [HOURS.dims, MURKY],
])

const mixed = (one: Hour, other: Hour, share: number): Hour => {
  if (share <= 0 || one === other) return one
  if (share >= 1) return other
  const color = (of: Colors) => one[of].clone().lerp(other[of], share)
  const mix = (of: Exclude<keyof Hour, Colors>) =>
    one[of] + (other[of] - one[of]) * share
  return {
    ...{ sky: color("sky"), earth: color("earth"), moon: color("moon") },
    ...{ haze: color("haze"), mirrored: color("mirrored"), gap: color("gap") },
    ...{ light: mix("light"), moonlight: mix("moonlight") },
    ...{ clouded: mix("clouded"), mist: mix("mist"), shadows: mix("shadows") },
    ...{ lamps: mix("lamps"), glow: mix("glow") },
    ...{ exposure: mix("exposure"), day: mix("day") },
  }
}

const shareOf = (now: number, from: number, to: number) => {
  const share = Math.min(1, Math.max(0, (now - from) / (to - from)))
  return share * share * (3 - 2 * share)
}

/** What time it is, in minutes after midnight, on a stroll that has gone on for so many seconds. */
export const minuteAfter = (
  { minute }: Readonly<{ minute?: number }>,
  since: number,
): number => {
  if (minute !== undefined) return minute + since * MINUTES_PER_SECOND
  const { from, to } = STROLL
  const share = Math.min(1, Math.max(0, (since - from) / (to - from)))
  return DAY.closes + share * (DAY.dawn - DAY.closes)
}

/** One of the two days, at a time that is counted from its first. */
const hourOf = (skies: Skies, now: number): Hour => {
  const next = skies.findIndex(([at]) => at > now)
  const [[from, one], [to, other]] = [skies[next - 1], skies[next]]
  return mixed(one, other, shareOf(now, from, to))
}

/** `minute` is what time it is, after any midnight. */
export const skyAt = (
  minute: number,
  { rain, flash, surge = 0 }: Air = { rain: 0, flash: 0 },
): Sky => {
  const first = HOURS.lightens
  const now = first + ((minute - first + MINUTES_PER_DAY) % MINUTES_PER_DAY)
  const { clouded, ...is } = mixed(
    hourOf(SUNNY_DAY, now),
    hourOf(CLOUDY_DAY, now),
    cloudsIn(rain),
  )
  const wet = rain / HARD
  const far = (color: Color) =>
    color
      .clone()
      .lerp(LIGHTNING.haze, flash * LIGHTNING.share)
      .lerp(SURGING.haze, surge * SURGING.far)
  return {
    ...is,
    ...{ haze: far(is.haze), mirrored: far(is.mirrored) },
    sky: is.sky.clone().lerp(SURGING.sky, surge * SURGING.near),
    lamps: is.lamps * (1 - SURGING.lamps * surge),
    light:
      is.light - 0.12 * wet + flash * LIGHTNING.light + surge * SURGING.light,
    moonlight: is.moonlight - clouded * wet,
    mist: is.mist * (1 - 0.3 * wet) + SURGING.mist * surge,
    rain,
  }
}
