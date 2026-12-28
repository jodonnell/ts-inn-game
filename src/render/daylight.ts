import { Color } from "three"
import { lerp } from "@/src/shared/render/easing"
import { HOURS } from "@/src/shared/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"

/*
 * How the light of the inn looks at each time of day. Only the looks: when it is which is said for
 * all in src/shared, so that the windows show what the street does. A day is sunny, and the clouds that
 * hide the sun come with the rain: see clouds.ts.
 */

export type Shine = Readonly<{ color: Color; strength: number }>

export type Daylight = Readonly<{
  /**
   * How far the light through the windows goes east (x) and south (z) for each
   * tile it falls. Both are above zero: it comes in over the north-west, where
   * the walls with windows are.
   */
  shift: Readonly<{ x: number; z: number }>
  /** The sun or the moon, straight through the windows. */
  sun: Shine
  /** Soft light over the low walls, which gives everything its shadow. */
  key: Shine
  /** Light from all around: from above, and back up from the floor. */
  sky: Shine & Readonly<{ ground: Color }>
  /** What the windows give off into the room. */
  glow: Shine
  /** How bright the lamps are, up to 1. */
  lamps: number
  /** The sky that is seen through the windows, up high and down low. */
  pane: Readonly<{ high: Color; low: Color }>
  /** The ground around the rooms. */
  outside: Color
  /** How hard it rains, up to 1. Never by the time of day: see storm.ts. */
  rain: number
  /** From 0 by day to 1 as long as it is dark. */
  night: number
  /** How far the hills are lost in haze, from 0 to 1. */
  haze: number
}>

/** One time of day. In between, everything goes evenly from one to the next. */
type Moment = Readonly<{
  /** In minutes after midnight. */
  at: number
  sun: readonly [color: number, strength: number]
  key: readonly [color: number, strength: number]
  sky: readonly [color: number, ground: number, strength: number]
  glow: readonly [color: number, strength: number]
  lamps: number
  pane: readonly [high: number, low: number]
  outside: number
  night: number
  haze: number
}>
type Look = Omit<Moment, "at">

const MOON = 0xa9c0ff
/** So many minutes after dark the moon is up. */
const MOON_RISES = 90
const NIGHT: Look = {
  sun: [MOON, 2.6],
  key: [0xc0c6e6, 0.95],
  sky: [0xa3abcf, 0x806a62, 0.8],
  glow: [0x86a2f0, 1.2],
  lamps: 1,
  pane: [0x0e1a48, 0x33488a],
  outside: 0x282130,
  night: 1,
  haze: 0,
}
const DAWN: Look = {
  sun: [0xff9a5c, 0],
  key: [0xc8c0e0, 0.92],
  sky: [0xb4acd0, 0x7e6c70, 0.9],
  glow: [0xb79cc8, 5],
  lamps: 1,
  pane: [0x50507e, 0xa8809a],
  outside: 0x2a2434,
  night: 0,
  haze: 0.35,
}
const MORNING: Look = {
  sun: [MOON, 0],
  key: [0xffe4d2, 1.15],
  sky: [0xd2c6d0, 0x957a70, 1.25],
  glow: [0xdcc2c6, 6],
  lamps: 0.7,
  pane: [0x7c7184, 0xad9ca2],
  outside: 0x2f282e,
  night: 0,
  haze: 0.6,
}
/** Under clouds: hazy, with light from all over and no sun, as in the street. See sky.ts of the town. */
const MURKY: Look = {
  sun: [MOON, 0],
  key: [0xfff0dc, 1.55],
  sky: [0xe9e8dc, 0xbca893, 1.75],
  glow: [0xdde0d0, 7],
  lamps: 0.4,
  pane: [0x868d87, 0xaeb4aa],
  outside: 0x4c4644,
  night: 0,
  haze: 0.65,
}
const DUSK: Look = {
  sun: [0xff7a3c, 0],
  key: [0xe6c6c4, 1],
  sky: [0xc0acc4, 0x86706c, 0.95],
  glow: [0xb497b8, 3],
  lamps: 1,
  pane: [0x463e5e, 0x846a80],
  outside: 0x2a2030,
  night: 0,
  haze: 0.35,
}

/** As the sun comes up over the hills */
const FIRST_SUN: Look = {
  sun: [0xff9a5c, 0],
  key: [0xe0ccd4, 1],
  sky: [0xbcb4d4, 0x886f70, 1],
  glow: [0xd8b0b4, 4.6],
  lamps: 0.85,
  pane: [0x6070a8, 0xcc9c96],
  outside: 0x2b2531,
  night: 0,
  haze: 0.15,
}
const SUNRISE: Look = {
  sun: [0xffa468, 5],
  key: [0xffdcc4, 1.1],
  sky: [0xc8c4dc, 0x957a70, 1.1],
  glow: [0xffc4a0, 4],
  lamps: 0.65,
  pane: [0x7795d2, 0xffc594],
  outside: 0x2c252d,
  night: 0,
  haze: 0,
}
const SUNNY_MORNING: Look = {
  sun: [0xffdcae, 14],
  key: [0xfff2e0, 1.4],
  sky: [0xdfe6f8, 0xb09a88, 1.6],
  glow: [0xd5e4ff, 3],
  lamps: 0.2,
  pane: [0x7cb0ea, 0xdcefff],
  outside: 0x3b3236,
  night: 0,
  haze: 0,
}
const NOON: Look = {
  sun: [0xfff1d8, 17],
  key: [0xfff8ee, 1.6],
  sky: [0xeaf0fa, 0xbfae9c, 1.75],
  glow: [0xe0ecff, 3],
  lamps: 0.03,
  pane: [0x74b2f0, 0xe4f4ff],
  outside: 0x56494c,
  night: 0,
  haze: 0,
}
const AFTERNOON: Look = {
  sun: [0xffe0ae, 15],
  key: [0xfff0d8, 1.45],
  sky: [0xeae6f0, 0xb89e8c, 1.7],
  glow: [0xeceaf4, 2.6],
  lamps: 0.12,
  pane: [0x80aee0, 0xffeccb],
  outside: 0x4e4246,
  night: 0,
  haze: 0,
}
const GOLDEN: Look = {
  sun: [0xffa052, 11],
  key: [0xffd6ae, 1.15],
  sky: [0xd4c6d8, 0x9a7a6c, 1.1],
  glow: [0xffbe90, 2.2],
  lamps: 0.7,
  pane: [0x7384c2, 0xffae72],
  outside: 0x3a2836,
  night: 0,
  haze: 0,
}

/** When the sun is up, in minutes after midnight. Otherwise the moon is. */
const SUN = { up: 5.6 * 60, down: HOURS.night }
/** From dawn to dusk, in order: on a sunny day, */
const SUNNY: readonly Moment[] = [
  { at: SUN.up, ...FIRST_SUN },
  { at: HOURS.morning, ...SUNRISE },
  { at: HOURS.day, ...SUNNY_MORNING },
  { at: 12.5 * 60, ...NOON },
  { at: 15.5 * 60, ...AFTERNOON },
  { at: HOURS.dims + 40, ...GOLDEN },
]
/** and under clouds. */
const CLOUDY: readonly Moment[] = [
  { at: HOURS.morning, ...MORNING },
  { at: HOURS.day, ...MURKY },
  { at: HOURS.dims, ...MURKY },
]
/** All of it in order. The nights are the same. */
const throughout = (day: readonly Moment[]): readonly Moment[] => [
  { at: 0, ...NIGHT },
  { at: HOURS.lightens, ...NIGHT },
  { at: HOURS.dawn, ...DAWN },
  ...day,
  { at: HOURS.dusk, ...DUSK },
  { at: HOURS.night, ...NIGHT, sun: [MOON, 0] },
  { at: HOURS.night + MOON_RISES, ...NIGHT },
  { at: MINUTES_PER_DAY, ...NIGHT },
]
const [SUNNY_DAY, CLOUDY_DAY] = [SUNNY, CLOUDY].map(throughout)

/** The way the moon shines in. The sun goes round. */
const MOON_SHIFT = { x: 0.7, z: 1.1 }

const shiftAt = (minuteOfDay: number) => {
  if (minuteOfDay < SUN.up || minuteOfDay >= SUN.down) return MOON_SHIFT
  /** From 0 in the morning to 1 in the evening. */
  const gone = (minuteOfDay - SUN.up) / (SUN.down - SUN.up)
  const length = lerp(1.3, 2.4, (2 * gone - 1) ** 2)
  const turn = lerp(0.3, 0.95, gone)
  return { x: length * Math.sin(turn), z: length * Math.cos(turn) }
}

const lookAt = (moments: readonly Moment[], minuteOfDay: number): Daylight => {
  const next = Math.max(
    1,
    moments.findIndex(({ at }) => at > minuteOfDay),
  )
  const [from, to] = [moments[next - 1], moments[next]]
  const share = (minuteOfDay - from.at) / (to.at - from.at)
  const color = (one: number, other: number) =>
    new Color(one).lerp(new Color(other), share)
  const shine = (
    [one, weak]: readonly [number, number],
    [other, strong]: readonly [number, number],
  ): Shine => ({
    color: color(one, other),
    strength: lerp(weak, strong, share),
  })
  return {
    shift: shiftAt(minuteOfDay),
    sun: shine(from.sun, to.sun),
    key: shine(from.key, to.key),
    sky: {
      ...shine([from.sky[0], from.sky[2]], [to.sky[0], to.sky[2]]),
      ground: color(from.sky[1], to.sky[1]),
    },
    glow: shine(from.glow, to.glow),
    lamps: lerp(from.lamps, to.lamps, share),
    pane: {
      high: color(from.pane[0], to.pane[0]),
      low: color(from.pane[1], to.pane[1]),
    },
    outside: color(from.outside, to.outside),
    rain: 0,
    night: lerp(from.night, to.night, share),
    haze: lerp(from.haze, to.haze, share),
  }
}

const mixShines = (from: Shine, to: Shine, share: number): Shine => ({
  color: from.color.clone().lerp(to.color, share),
  strength: lerp(from.strength, to.strength, share),
})

/**
 * The light so many minutes after midnight, up to a whole day, with so much of the sky under
 * clouds, from 0 to 1. The rain itself isn't in it: see storm.ts.
 */
export const daylightAt = (minuteOfDay: number, clouds = 0): Daylight => {
  const sunny = lookAt(SUNNY_DAY, minuteOfDay)
  if (clouds <= 0) return sunny
  const cloudy = lookAt(CLOUDY_DAY, minuteOfDay)
  if (clouds >= 1) return cloudy
  const shine = (of: "sun" | "key" | "sky" | "glow") =>
    mixShines(sunny[of], cloudy[of], clouds)
  const color = (from: Color, to: Color) => from.clone().lerp(to, clouds)
  return {
    ...sunny,
    ...{ sun: shine("sun"), key: shine("key"), glow: shine("glow") },
    sky: {
      ...shine("sky"),
      ground: color(sunny.sky.ground, cloudy.sky.ground),
    },
    lamps: lerp(sunny.lamps, cloudy.lamps, clouds),
    pane: {
      high: color(sunny.pane.high, cloudy.pane.high),
      low: color(sunny.pane.low, cloudy.pane.low),
    },
    outside: color(sunny.outside, cloudy.outside),
    haze: lerp(sunny.haze, cloudy.haze, clouds),
  }
}
