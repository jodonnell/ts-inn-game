import { Color, type BufferGeometry } from "three"
import { BLACKOUT, clunksAt } from "@/src/sim/blackout"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Power, Seance } from "@/src/sim/state"
import { smooth } from "@/src/shared/render/easing"
import {
  ball,
  block,
  cover,
  cutout,
  join,
  polished,
  rod,
  type Corner,
} from "@/src/shared/render/shapes"
import type { Daylight, Shine } from "./daylight"
import { EVERYWHERE, type Circle } from "./shine"
import type { SpacePoint } from "@/src/shared/render/space"
import { WALL_HEIGHT } from "./view"

/*
 * How the inn looks while its power is out: the light there still is, and
 * the fuse box, whose lamp blinks red. See src/sim/power.ts.
 */

/** How bright something is over time: [seconds, share], and even from each to the next. */
type Course = readonly (readonly [at: number, level: number])[]
const levelIn = (course: Course, seconds: number): number => {
  const next = course.findIndex(([at]) => at > seconds)
  if (next === -1) return course.at(-1)![1]
  if (next === 0) return course[0][1]
  const [[from, before], [to, after]] = [course[next - 1], course[next]]
  return before + (after - before) * smooth((seconds - from) / (to - from))
}

const OUT_AT = BLACKOUT.clunks.at(-1)!

/**
 * How bright the lamps are, and the lightning that puts them out, by seconds since that
 * strikes. They sag twice and surge, and then go out one after the other. The light never
 * changes more than three times in a second: more than that can make people ill.
 */
const GOING: Readonly<Record<"lamps" | "flash", Course>> = {
  lamps: [
    ...([
      [0.1, 1],
      [0.35, 0.15],
      [0.6, 0.2],
      [0.8, 0.85],
    ] as const),
    ...([
      [1.1, 0.85],
      [1.25, 0.1],
      [1.55, 0.15],
      [1.7, 1.4],
    ] as const),
    ...([
      [OUT_AT - 0.03, 1.4],
      [OUT_AT, 0],
    ] as const),
  ],
  flash: [
    ...([
      [0, 0],
      [0.05, 1],
      [0.2, 0.85],
      [0.55, 0],
    ] as const),
  ],
}
/** With reduced motion there is a soft flash, and all of them fade at once. */
const GOING_CALM: typeof GOING = {
  lamps: [
    [0.8, 1],
    [OUT_AT, 0],
  ],
  flash: [
    [0, 0],
    [0.5, 0.3],
    [1.4, 0],
  ],
}
/** How much of the lamps' light is left around after each clunk. */
const LEFT = [1, 0.78, 0.55, 0.32, 0]
/** One sees more and more of the dark, once it is no longer black. */
const SIGHT: Course = [
  [BLACKOUT.over, 0],
  [BLACKOUT.over + 1.1, 1],
]

/**
 * How bright the lamps are as the power comes back, by seconds: they come on, drop once
 * and then stay. That is fewer changes than may bother anyone who minds flashes.
 */
const COMING: Course = [
  ...([
    [0, 0],
    [0.1, 0.75],
    [0.22, 0.12],
    [0.55, 0.2],
    [0.95, 1],
  ] as const),
]
/** With reduced motion they only come on. */
const COMING_CALM: Course = [
  [0, 0],
  [1, 1],
]

/** What there is to see by, each from 0 to 1. */
export type LightsNow = Readonly<{
  /** How bright those lamps are that are on, which is over 1 in a surge, */
  lamps: number
  /** and how much of their light there is around. */
  around: number
  /** How many clunks there have been, each with lamps that went out: see `stillLit`. */
  clunks: number
  /** Of the lightning that puts the power out. */
  flash: number
  /** How much one sees of what light there is else. */
  sight: number
}>
const ALL_ON: LightsNow = {
  ...{ lamps: 1, around: 1, clunks: 0, flash: 0, sight: 1 },
}

export const lightsAt = (
  power: Power | null,
  step: number,
  isCalm: boolean,
  { stepsPerSecond }: Config = CONFIG,
): LightsNow => {
  if (power === null) return ALL_ON
  if ("back" in power) {
    const seconds = (step - power.back) / stepsPerSecond
    const lamps = levelIn(isCalm ? COMING_CALM : COMING, seconds)
    return { ...ALL_ON, lamps, around: lamps }
  }
  const seconds = (step - power.out) / stepsPerSecond
  const course = isCalm ? GOING_CALM : GOING
  const lamps = levelIn(course.lamps, seconds)
  const clunks = isCalm ? 0 : clunksAt(seconds)
  return {
    ...{ lamps, clunks, around: Math.min(1, lamps) * LEFT[clunks] },
    flash: power.byHand || power.noFuel ? 0 : levelIn(course.flash, seconds),
    sight: seconds < OUT_AT ? 1 : levelIn(SIGHT, seconds),
  }
}

/** While the fuses are loose in a séance they sag twice, and then are nearly up again. */
const LOOSE: Course = [
  ...([
    [0, 1],
    [0.3, 0.3],
    [0.8, 0.85],
    [1.2, 0.35],
    [1.9, 1],
    [2.6, 1],
  ] as const),
]
/** With reduced motion they only are dimmer, */
const LOOSE_CALM: Course = [
  [0, 1],
  [1, 0.55],
]

/** How bright the lamps are for that, from 0 to 1: see src/sim/seance.ts. */
export const flickerAt = (
  seance: Seance | undefined,
  step: number,
  isCalm: boolean,
  { stepsPerSecond }: Config = CONFIG,
): number => {
  if (!seance?.loose) return 1
  const seconds = Math.max(0, step - seance.loose.since) / stepsPerSecond
  return isCalm
    ? levelIn(LOOSE_CALM, seconds)
    : levelIn(LOOSE, seconds % LOOSE.at(-1)![0])
}

/** Lamps nearer to each other than this go out at once, in tiles. */
const AS_ONE = 0.3
/**
 * Within which circle lamps are still on after so many clunks, for who stands there when
 * they begin to go out: only the nearest is until the last.
 */
export const stillLit = (
  { x, z }: Readonly<{ x: number; z: number }>,
  lamps: readonly SpacePoint[],
  clunks: number,
): Circle => {
  if (clunks === 0) return EVERYWHERE
  const away = lamps
    .map((lamp) => Math.hypot(lamp.x - x, lamp.z - z))
    .toSorted((one, other) => one - other)
  const left = Math.max(1, BLACKOUT.clunks.length - clunks)
  const next = away.findIndex(
    (each, i) => i >= left && each - away[i - 1] >= AS_ONE,
  )
  if (next === -1) return EVERYWHERE
  return { x, z, radius: (away[next - 1] + away[next]) / 2 }
}

/**
 * More of the light around than the opening scene has with its lamps off, as people have
 * to find their way in this. It is as pale and cold as moonlight.
 */
const AROUND = { sky: 0.38, key: 0.28, color: new Color(0x92b6ff), share: 0.6 }
/**
 * What a flash adds to that. It is as cold as light gets, and most of it casts shadows:
 * for a moment one sees all of a room, however far its windows are.
 */
const FLASH = {
  ...{ color: new Color(0x86b4ff), ground: new Color(0x4f7ddd) },
  ...{ sky: 3.2, key: 9, sun: 26 },
}
/** How much of the light around is left while all is black. */
const BLACK = 0.02

/** The light as it is with the lamps so, and so much of a flash, from 0 to 1. */
export const madeOut = (
  light: Daylight,
  { lamps, around, sight }: LightsNow,
  flash = 0,
): Daylight => {
  if (lamps === 1 && around === 1 && flash === 0) return light
  const seen = BLACK + (1 - BLACK) * sight
  const lit = ({ color, strength }: Shine, more: number, struck: number) => {
    const sum = strength + more * (1 - around) + struck * flash
    const share = sum > 0 ? (struck * flash) / sum : 0
    return {
      color: color
        .clone()
        .lerp(AROUND.color, AROUND.share * (1 - around))
        .lerp(FLASH.color, share),
      strength: sum * seen,
    }
  }
  const dimmed = (color: Color) => color.clone().multiplyScalar(seen)
  return {
    ...light,
    sky: {
      ...lit(light.sky, AROUND.sky, FLASH.sky),
      ground: light.sky.ground.clone().lerp(FLASH.ground, flash),
    },
    key: lit(light.key, AROUND.key, FLASH.key),
    sun: lit(light.sun, 0, FLASH.sun),
    glow: { ...light.glow, strength: light.glow.strength * seen },
    pane: { high: dimmed(light.pane.high), low: dimmed(light.pane.low) },
    outside: dimmed(light.outside),
    // They were dimmed by what is around already.
    lamps: around > 0 ? (light.lamps * lamps) / around : 0,
  }
}

/** A light that is not one of the lamps: how it shines, and how far in tiles. */
export const STOVE = { color: 0xff8a3c, strength: 5, reach: 6 }
export const ALARM = { color: 0xff2a1a, strength: 7, reach: 5 }

/** The lamp of the fuse box goes on and off once in so many seconds: slowly enough for all. */
const BLINK_SECONDS = 1.5
/** How bright it is after so many, from 0 to 1. */
export const blinkAt = (seconds: number): number =>
  smooth(0.5 + 0.9 * Math.cos((seconds * 2 * Math.PI) / BLINK_SECONDS))

/** The parts of the fuse box: how big it is, and how high over the floor. */
const BOX = { half: 0.21, bottom: 1.2, height: 0.5, deep: 0.13 }
const GREY = { door: 0x8d989c, frame: 0x656f74, dark: 0x363c40 }

/** A bolt of lightning, from its top. */
const BOLT: readonly Corner[] = [
  [0.012, 0.075],
  [-0.03, -0.008],
  [-0.004, -0.008],
  [-0.014, -0.075],
  [0.032, 0.014],
  [0.006, 0.014],
]

/**
 * The fuse box on a wall that faces south, whose middle is here at the foot of that: a
 * tin box with a bolt on its door, and a pipe for the wires that goes up the wall.
 */
export const fuseBox = ({
  x,
  z,
}: Readonly<{ x: number; z: number }>): BufferGeometry => {
  const { half, bottom, height, deep } = BOX
  const tin = (...args: Parameters<typeof block>) =>
    cover(block(...args), "plain", 0.5)
  const middle = bottom + height * 0.5
  return join([
    tin(
      { x: x - half, z: z - 0.02, width: 2 * half, depth: deep - 0.02 },
      ...([bottom, height, GREY.frame, 0.015] as const),
    ),
    tin(
      { x: x - half + 0.03, z, width: 2 * half - 0.06, depth: deep },
      ...([bottom + 0.03, height - 0.06, GREY.door, 0.012] as const),
    ),
    // The sign on its door, and its handle
    tin(
      { x: x - 0.075, z: z + deep - 0.01, width: 0.15, depth: 0.018 },
      ...([middle - 0.13, 0.2, 0xf2c230, 0.004] as const),
    ),
    cutout(BOLT, 0, 0.006, GREY.dark).translate(
      x,
      middle - 0.03,
      z + deep + 0.007,
    ),
    polished(
      block(
        { x: x + half - 0.075, z: z + deep - 0.01, width: 0.022, depth: 0.035 },
        ...([middle - 0.1, 0.12, GREY.dark, 0.006] as const),
      ),
    ),
    ...[-0.07, 0.07].map((aside) =>
      cover(
        rod(
          [
            [x + aside, bottom + height - 0.02, z + 0.045],
            [x + aside, WALL_HEIGHT - 0.02, z + 0.045],
          ],
          ...([0.02, GREY.frame] as const),
        ),
        "plain",
        0.5,
      ),
    ),
  ])
}

/** Its lamp, in the space of the inn. */
export const fuseLamp = (
  foot: Readonly<{ x: number; z: number }>,
): BufferGeometry => {
  const { x, y, z } = fuseLampAt(foot)
  return ball({ x, z }, y, 0.034, 0xffffff)
}

/** The colour of that lamp, and how bright it is: it blinks while the power is out. */
export const lampOfFuses = (
  isOut: boolean,
  share: number,
): [color: number, level: number] =>
  isOut ? [0xff2a1a, 4 * share] : [0x4fd06a, 0.8 * share]

/** Its lamp, over the sign: green, or red while the power is out. */
export const fuseLampAt = ({
  x,
  z,
}: Readonly<{ x: number; z: number }>): SpacePoint => ({
  ...{ x: x - 0.09, y: BOX.bottom + BOX.height - 0.085, z: z + BOX.deep },
})
