import { Color } from "three"

/*
 * How the light of the inn looks at each time of day. Only the looks: when the
 * clock calls it night is up to the rules.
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
}>

/** One time of day. In between, everything goes evenly from one to the next. */
type Moment = Readonly<{
  hour: number
  sun: readonly [color: number, strength: number]
  key: readonly [color: number, strength: number]
  sky: readonly [color: number, ground: number, strength: number]
  glow: readonly [color: number, strength: number]
  lamps: number
  pane: readonly [high: number, low: number]
  outside: number
}>

const NIGHT: Omit<Moment, "hour"> = {
  sun: [0xa9c0ff, 2.6],
  key: [0xc0c6e6, 0.95],
  sky: [0xa3abcf, 0x806a62, 0.8],
  glow: [0x86a2f0, 1.2],
  lamps: 1,
  pane: [0x0e1a48, 0x33488a],
  outside: 0x282130,
}

/** In order through the day. */
const MOMENTS: readonly Moment[] = [
  { hour: 0, ...NIGHT },
  { hour: 4.2, ...NIGHT },
  {
    hour: 4.9,
    ...NIGHT,
    sun: [0xa9c0ff, 0],
    pane: [0x182a66, 0x4562ac],
    outside: 0x231c29,
  },
  {
    hour: 5.6,
    sun: [0xff9a5c, 0],
    key: [0xb4c4f0, 0.9],
    sky: [0xa4b4e4, 0x7c6f78, 0.9],
    glow: [0x6f9cff, 17],
    lamps: 1,
    pane: [0x3158ac, 0x9cc0f4],
    outside: 0x2a2434,
  },
  {
    hour: 6.5,
    sun: [0xffa468, 5],
    key: [0xffdcc4, 1.1],
    sky: [0xc8c4dc, 0x957a70, 1.1],
    glow: [0xffc4a0, 4],
    lamps: 0.65,
    pane: [0x7795d2, 0xffc594],
    outside: 0x2c252d,
  },
  {
    hour: 8.5,
    sun: [0xffdcae, 14],
    key: [0xfff2e0, 1.4],
    sky: [0xdfe6f8, 0xb09a88, 1.6],
    glow: [0xd5e4ff, 3],
    lamps: 0.2,
    pane: [0x7cb0ea, 0xdcefff],
    outside: 0x3b3236,
  },
  {
    hour: 12.5,
    sun: [0xfff1d8, 17],
    key: [0xfff8ee, 1.6],
    sky: [0xeaf0fa, 0xbfae9c, 1.75],
    glow: [0xe0ecff, 3],
    lamps: 0.03,
    pane: [0x74b2f0, 0xe4f4ff],
    outside: 0x56494c,
  },
  {
    hour: 16,
    sun: [0xffe0ae, 15],
    key: [0xfff0d8, 1.45],
    sky: [0xeae6f0, 0xb89e8c, 1.7],
    glow: [0xeceaf4, 2.6],
    lamps: 0.12,
    pane: [0x80aee0, 0xffeccb],
    outside: 0x4e4246,
  },
  {
    hour: 18.3,
    sun: [0xffa052, 11],
    key: [0xffd6ae, 1.15],
    sky: [0xd4c6d8, 0x9a7a6c, 1.1],
    glow: [0xffbe90, 2.2],
    lamps: 0.7,
    pane: [0x7384c2, 0xffae72],
    outside: 0x3a2836,
  },
  {
    hour: 19.6,
    sun: [0xff7a3c, 0],
    key: [0xc2b4dc, 0.9],
    sky: [0xb0accf, 0x7e6868, 0.9],
    glow: [0xa994e0, 1.6],
    lamps: 1,
    pane: [0x374088, 0xb87498],
    outside: 0x231a2b,
  },
  { hour: 20.2, ...NIGHT, sun: [0xa9c0ff, 0], pane: [0x1c2560, 0x58508f] },
  { hour: 21.5, ...NIGHT },
  { hour: 24, ...NIGHT },
]

const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** When the sun comes up and goes down, in hours. Otherwise the moon is out. */
const SUN = { up: 5.6, down: 19.6 }
const MOON_SHIFT = { x: 0.7, z: 1.1 }

const shiftAt = (hour: number) => {
  if (hour < SUN.up || hour >= SUN.down) return MOON_SHIFT
  /** From 0 in the morning to 1 in the evening. */
  const gone = (hour - SUN.up) / (SUN.down - SUN.up)
  const length = mix(1.3, 2.4, (2 * gone - 1) ** 2)
  const turn = mix(0.3, 0.95, gone)
  return { x: length * Math.sin(turn), z: length * Math.cos(turn) }
}

/** The light so many minutes after midnight, up to a whole day. */
export const daylightAt = (minuteOfDay: number): Daylight => {
  const hour = minuteOfDay / 60
  const next = Math.max(
    1,
    MOMENTS.findIndex((moment) => moment.hour > hour),
  )
  const [from, to] = [MOMENTS[next - 1], MOMENTS[next]]
  const share = (hour - from.hour) / (to.hour - from.hour)
  const color = (one: number, other: number) =>
    new Color(one).lerp(new Color(other), share)
  const shine = (
    [one, weak]: readonly [number, number],
    [other, strong]: readonly [number, number],
  ): Shine => ({
    color: color(one, other),
    strength: mix(weak, strong, share),
  })
  return {
    shift: shiftAt(hour),
    sun: shine(from.sun, to.sun),
    key: shine(from.key, to.key),
    sky: {
      ...shine([from.sky[0], from.sky[2]], [to.sky[0], to.sky[2]]),
      ground: color(from.sky[1], to.sky[1]),
    },
    glow: shine(from.glow, to.glow),
    lamps: mix(from.lamps, to.lamps, share),
    pane: {
      high: color(from.pane[0], to.pane[0]),
      low: color(from.pane[1], to.pane[1]),
    },
    outside: color(from.outside, to.outside),
    rain: 0,
  }
}
