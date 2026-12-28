import { Color } from "three"
import { lerp } from "@/src/shared/render/easing"
import { HOURS } from "@/src/shared/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"

/*
 * How the light of the inn looks at each time of day. Only the looks: when it is which is said for
 * all in src/shared, so that the windows show what the street does.
 */

export type Shine = Readonly<{ color: Color; strength: number }>

export type Daylight = Readonly<{
  /**
   * How far the light through the windows goes east (x) and south (z) for each
   * tile it falls. Both are above zero: it comes in over the north-west, where
   * the walls with windows are.
   */
  shift: Readonly<{ x: number; z: number }>
  /** The moon, straight through the windows: by day it is too hazy for any sun. */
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
  sun: [MOON, 0],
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
/** Hazy, with light from all over and no sun, as in the street: see sky.ts of the town. */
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
  sun: [MOON, 0],
  key: [0xe6c6c4, 1],
  sky: [0xc0acc4, 0x86706c, 0.95],
  glow: [0xb497b8, 3],
  lamps: 1,
  pane: [0x463e5e, 0x846a80],
  outside: 0x2a2030,
  night: 0,
  haze: 0.35,
}

/** In order through the day. */
const MOMENTS: readonly Moment[] = [
  { at: 0, ...NIGHT },
  { at: HOURS.lightens, ...NIGHT },
  { at: HOURS.dawn, ...DAWN },
  { at: HOURS.morning, ...MORNING },
  { at: HOURS.day, ...MURKY },
  { at: HOURS.dims, ...MURKY },
  { at: HOURS.dusk, ...DUSK },
  { at: HOURS.night, ...NIGHT, sun: [MOON, 0] },
  { at: HOURS.night + MOON_RISES, ...NIGHT },
  { at: MINUTES_PER_DAY, ...NIGHT },
]

/** The way the moon shines in. */
const SHIFT = { x: 0.7, z: 1.1 }

/** The light so many minutes after midnight, up to a whole day. */
export const daylightAt = (minuteOfDay: number): Daylight => {
  const next = Math.max(
    1,
    MOMENTS.findIndex(({ at }) => at > minuteOfDay),
  )
  const [from, to] = [MOMENTS[next - 1], MOMENTS[next]]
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
    shift: SHIFT,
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
