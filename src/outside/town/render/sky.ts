import { Color } from "three"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { DAY, MINUTES_PER_SECOND } from "@/src/outside/town/sim/hours"

/*
 * The sky at each time of the day, by the clock of the inn. By day it is hazy, with light from
 * all over and hardly a shadow, and never sunny. It rains on some of the days on
 * which one goes out, whatever the hour.
 */

const RAINS: ReadonlySet<number> = new Set([2, 5, 7])
/** On a stroll without any hour it dawns from then on, and is as good as day then, in seconds. */
const STROLL = { from: 9 * 60, to: 14 * 60 }

/** How hard it rains on a night, from 0 to 1. */
export const rainOn = (night: number) => (RAINS.has(night % 8) ? 0.8 : 0)

/** What is as far between two times as their share says. */
type Mixed = Readonly<{
  sky: Color
  earth: Color
  light: number
  /** What shines from one side and makes the shadows: the moon, or a sun that nobody sees. */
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
  ...{ shadows: 0.4, lamps: 0.3, glow: 0.6, exposure: 1.5, day: 1 },
}
const DUSK: Hour = {
  ...{ sky: new Color(0xb894a4), earth: new Color(0x56485e), light: 1.8 },
  ...{ moon: new Color(0xffb48a), moonlight: 0.9, clouded: 0.4 },
  ...{ haze: new Color(0x5a4b66), mist: 1.1 },
  ...{ mirrored: new Color(0x453c58), gap: new Color(0x54464c) },
  ...{ shadows: 0.8, lamps: 0.7, glow: 0.85, exposure: 1.15, day: 0.4 },
}

/** What it is like at these minutes after midnight. In between it goes over from one to the next. */
const HOURS: readonly (readonly [minute: number, is: Hour])[] = [
  [DAY.closes - MINUTES_PER_DAY, NIGHT],
  [DAY.dawn - MINUTES_PER_DAY, DAWN],
  [6 * 60, MORNING],
  [8 * 60, MURKY],
  [17 * 60, MURKY],
  [18 * 60 + 50, DUSK],
  [DAY.evening, NIGHT],
  [DAY.closes, NIGHT],
]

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

/**
 * `since` is for how many seconds somebody has been out, and `minute` what time it is, after
 * any midnight.
 */
export const skyAt = (night: number, since: number, minute: number): Sky => {
  const isWet = RAINS.has(night % 8)
  const [[first]] = HOURS
  const now = first + ((minute - first + MINUTES_PER_DAY) % MINUTES_PER_DAY)
  const next = HOURS.findIndex(([at]) => at > now)
  const [[from, one], [to, other]] = [HOURS[next - 1], HOURS[next]]
  const share = shareOf(now, from, to)
  const color = (of: Colors) => one[of].clone().lerp(other[of], share)
  const mix = (of: Exclude<keyof Hour, Colors>) =>
    one[of] + (other[of] - one[of]) * share
  return {
    ...{ sky: color("sky"), earth: color("earth"), moon: color("moon") },
    ...{ haze: color("haze"), mirrored: color("mirrored"), gap: color("gap") },
    light: mix("light") - (isWet ? 0.12 : 0),
    moonlight: mix("moonlight") - (isWet ? mix("clouded") : 0),
    mist: mix("mist") * (isWet ? 0.7 : 1),
    ...{ shadows: mix("shadows"), lamps: mix("lamps"), glow: mix("glow") },
    ...{ exposure: mix("exposure"), day: mix("day") },
    // Showers come and go.
    rain: isWet ? 0.55 + 0.45 * Math.sin(since * 0.02 + night) : 0,
  }
}
