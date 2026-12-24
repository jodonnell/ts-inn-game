import { Color, type BufferGeometry } from "three"
import { CONFIG, type Config } from "@/src/sim/config"
import type { Power } from "@/src/sim/state"
import {
  ball,
  block,
  cover,
  cutout,
  join,
  polished,
  rod,
  type Corner,
} from "./shapes"
import type { Daylight, Shine } from "./daylight"
import type { SpacePoint } from "./space"
import { WALL_HEIGHT } from "./view"

/*
 * How the inn looks while its power is out: the light there still is, and
 * the fuse box, whose lamp blinks red. See src/sim/power.ts.
 */

const smooth = (share: number) => {
  const inside = Math.min(1, Math.max(0, share))
  return inside * inside * (3 - 2 * inside)
}

/**
 * How bright the lamps are as the power comes back, by seconds: they come on, drop once
 * and then stay. That is fewer changes than may bother anyone who minds flashes.
 */
const FLICKER = [
  [0, 0],
  [0.1, 0.75],
  [0.22, 0.12],
  [0.55, 0.2],
  [0.95, 1],
] as const
/** With reduced motion they only come on. */
const CALM = [
  [0, 0],
  [1, 1],
] as const

/**
 * How much of their light the lamps have in some step, from 0 to 1: all of it but for
 * while the power is out, and as it comes back.
 */
export const poweredAt = (
  power: Power | null,
  step: number,
  isCalm: boolean,
  { stepsPerSecond }: Config = CONFIG,
): number => {
  if (power === null) return 1
  if ("out" in power) return 0
  const seconds = (step - power.back) / stepsPerSecond
  const keys = isCalm ? CALM : FLICKER
  const next = keys.findIndex(([at]) => at > seconds)
  if (next === -1) return 1
  if (next === 0) return 0
  const [[from, before], [to, after]] = [keys[next - 1], keys[next]]
  return before + (after - before) * smooth((seconds - from) / (to - from))
}

/**
 * More of the light around than the opening scene has with its lamps off, as people have
 * to find their way in this.
 */
const AROUND = { sky: 0.38, key: 0.28 }
/**
 * What a flash adds to that. It is as cold as light gets, and most of it casts shadows:
 * for a moment one sees all of a room, however far its windows are.
 */
const FLASH = {
  ...{ color: new Color(0x86b4ff), ground: new Color(0x4f7ddd) },
  ...{ sky: 3.2, key: 9, sun: 26 },
}

/** The light with the lamps on for so much, and so much of a flash, from 0 to 1. */
export const madeOut = (
  light: Daylight,
  powered: number,
  flash = 0,
): Daylight => {
  if (powered === 1) return light
  const unlit = 1 - powered
  const struck = flash * unlit
  const lit = ({ color, strength }: Shine, around: number, more: number) => {
    const sum = strength + around * unlit + more * struck
    const share = (more * struck) / sum
    return { color: color.clone().lerp(FLASH.color, share), strength: sum }
  }
  return {
    ...light,
    sky: {
      ...lit(light.sky, AROUND.sky, FLASH.sky),
      ground: light.sky.ground.clone().lerp(FLASH.ground, struck),
    },
    key: lit(light.key, AROUND.key, FLASH.key),
    // None in the dark, so as not to divide by it
    sun: struck > 0 ? lit(light.sun, 0, FLASH.sun) : light.sun,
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
  blink: number,
): [color: number, level: number] =>
  isOut ? [0xff2a1a, 4 * blink] : [0x4fd06a, 0.8]

/** Its lamp, over the sign: green, or red while the power is out. */
export const fuseLampAt = ({
  x,
  z,
}: Readonly<{ x: number; z: number }>): SpacePoint => ({
  ...{ x: x - 0.09, y: BOX.bottom + BOX.height - 0.085, z: z + BOX.deep },
})
