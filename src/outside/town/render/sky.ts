import { Color } from "three"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { HOURS } from "@/src/shared/sim/hours"

/* The sky at each time of the day, by the clock of the game. A day is sunny, with long shadows. */

/** What is as far between two times as their share says. */
export type Sky = Readonly<{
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

type Colors = "sky" | "earth" | "moon" | "haze" | "mirrored" | "gap"

/** Of a dark blue sky, water shows less blue than there is. */
const gapIn = ({ r, g, b }: Color) => new Color(r * 1.9, g * 1.3, b * 0.6)
const LIT = { shadows: 1, lamps: 1, glow: 1, exposure: 1, day: 0 }

const NIGHT_HAZE = new Color(0x1b2a58)
const NIGHT: Sky = {
  ...{ sky: new Color(0x8a9cdc), earth: new Color(0x332d4e), light: 1.15 },
  ...{ moon: new Color(0xa9c0ff), moonlight: 1.5 },
  ...{ haze: NIGHT_HAZE, mirrored: NIGHT_HAZE, gap: gapIn(NIGHT_HAZE) },
  ...{ mist: 1, ...LIT },
}
const DAWN_HAZE = NIGHT_HAZE.clone().lerp(new Color(0xb07f92), 0.8)
const DAWN: Sky = {
  ...{ sky: new Color(0xf0b8c0), earth: new Color(0x7a6480), light: 2.25 },
  ...{ moon: new Color(0xffd0a8), moonlight: 2 },
  ...{ haze: DAWN_HAZE, mirrored: DAWN_HAZE, gap: gapIn(DAWN_HAZE) },
  ...{ mist: 1, ...LIT },
}
const MORNING: Sky = {
  ...{ sky: new Color(0xd6bcc0), earth: new Color(0x7c6c78), light: 2.4 },
  ...{ moon: new Color(0xffd8bc), moonlight: 0.9 },
  ...{ haze: new Color(0x857580), mist: 1.4 },
  ...{ mirrored: new Color(0x544a58), gap: new Color(0x5e5258) },
  ...{ shadows: 0.6, lamps: 0.5, glow: 0.75, exposure: 1.3, day: 0.6 },
}
const DUSK: Sky = {
  ...{ sky: new Color(0xb894a4), earth: new Color(0x56485e), light: 1.8 },
  ...{ moon: new Color(0xffb48a), moonlight: 0.9 },
  ...{ haze: new Color(0x5a4b66), mist: 1.1 },
  ...{ mirrored: new Color(0x453c58), gap: new Color(0x54464c) },
  ...{ shadows: 0.8, lamps: 0.7, glow: 0.85, exposure: 1.15, day: 0.4 },
}

const SUNRISE: Sky = {
  ...MORNING,
  ...{ sky: new Color(0xc6cbe6), earth: new Color(0x8c7668), light: 1.9 },
  ...{ moon: new Color(0xffc48c), moonlight: 1.7 },
  ...{ haze: new Color(0xa38d92), mist: 1 },
  ...{ mirrored: new Color(0x6b7390), gap: new Color(0x93858a) },
  ...{ shadows: 0.8, exposure: 1.45 },
}
const SUNNY: Sky = {
  ...{ sky: new Color(0xcfe0f6), earth: new Color(0xa8977c), light: 1.85 },
  ...{ moon: new Color(0xfff0d2), moonlight: 2.15 },
  ...{ haze: new Color(0xa4bccb), mist: 0.4 },
  ...{ mirrored: new Color(0x5f86ab), gap: new Color(0x7097b8) },
  ...{ shadows: 0.85, lamps: 0.22, glow: 0.45, exposure: 2, day: 1 },
}
const GOLDEN: Sky = {
  ...{ sky: new Color(0xd0bcd0), earth: new Color(0x94745e), light: 1.8 },
  ...{ moon: new Color(0xffb266), moonlight: 2 },
  ...{ haze: new Color(0xb4917f), mist: 0.7 },
  ...{ mirrored: new Color(0x7a6a86), gap: new Color(0x8f7262) },
  ...{ shadows: 0.9, lamps: 0.4, glow: 0.7, exposure: 1.65, day: 0.8 },
}

/** What it is like at these minutes after midnight. In between it goes over from one to the next. */
const DAY: readonly (readonly [minute: number, is: Sky])[] = [
  [HOURS.lightens, NIGHT],
  [HOURS.dawn, DAWN],
  [HOURS.morning, SUNRISE],
  [HOURS.day + 60, SUNNY],
  [HOURS.dims - 60, SUNNY],
  [HOURS.dims + 20, GOLDEN],
  [HOURS.dusk, DUSK],
  [HOURS.night, NIGHT],
  [HOURS.lightens + MINUTES_PER_DAY, NIGHT],
]

const mixed = (one: Sky, other: Sky, share: number): Sky => {
  if (share <= 0 || one === other) return one
  if (share >= 1) return other
  const color = (of: Colors) => one[of].clone().lerp(other[of], share)
  const mix = (of: Exclude<keyof Sky, Colors>) =>
    one[of] + (other[of] - one[of]) * share
  return {
    ...{ sky: color("sky"), earth: color("earth"), moon: color("moon") },
    ...{ haze: color("haze"), mirrored: color("mirrored"), gap: color("gap") },
    ...{ light: mix("light"), moonlight: mix("moonlight") },
    ...{ mist: mix("mist"), shadows: mix("shadows") },
    ...{ lamps: mix("lamps"), glow: mix("glow") },
    ...{ exposure: mix("exposure"), day: mix("day") },
  }
}

const shareOf = (now: number, from: number, to: number) => {
  const share = Math.min(1, Math.max(0, (now - from) / (to - from)))
  return share * share * (3 - 2 * share)
}

/** `minute` is what time it is, after any midnight. */
export const skyAt = (minute: number): Sky => {
  const first = HOURS.lightens
  const now = first + ((minute - first + MINUTES_PER_DAY) % MINUTES_PER_DAY)
  const next = DAY.findIndex(([at]) => at > now)
  const [[from, one], [to, other]] = [DAY[next - 1], DAY[next]]
  return mixed(one, other, shareOf(now, from, to))
}
