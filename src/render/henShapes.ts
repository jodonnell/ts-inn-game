import { lump } from "@/src/shared/render/bodies"
import { join, rod } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * The hen that walks in on some later days, larger than life so that she is seen at once,
 * and her eggs, whole and broken. She is white, as the floors are dark. Each has its middle at the origin, and looks along z.
 */

const FEATHERS = 0xf6efe2
const DARK = 0xd9bd92
const PALE = 0xfffaf0
const RED = 0xd8262c
const YELLOW = 0xf2b233
const BLACK = 0x17120f
const WHITE = 0xfffaf0
const EGG = 0xfbe3c6
const YOLK = 0xffab1a

/** Where her neck goes into her body, for her to peck from, and her legs. */
export const NECK = { y: 0.34, z: 0.13 }
export const HIP = { x: 0.07, y: 0.17, z: -0.01 }

/** All of her that doesn't move by itself. */
export const henBody = () =>
  join([
    lump([0, 0.29, 0], [0.16, 0.155, 0.22], FEATHERS, { sides: 14, rings: 10 }),
    lump([0, 0.29, 0.1], [0.125, 0.14, 0.13], PALE, { sides: 12, rings: 8 }),
    // Her tail, spread and held up
    ...[-1, 0, 1].map((side) =>
      lump([0.045 * side, 0.42, -0.21], [0.03, 0.15, 0.075], DARK, {
        ...{ back: 0.5, turn: 0.25 * side },
      }),
    ),
    ...SIDES.map((side) =>
      lump([signOf(side) * 0.145, 0.3, -0.03], [0.04, 0.095, 0.16], DARK, {
        ...{ sides: 12, rings: 8 },
      }),
    ),
  ])

/** Her neck and head, from where that begins. */
export const henHead = () =>
  join([
    lump([0, 0.08, 0.02], [0.07, 0.13, 0.07], PALE, { sides: 12, rings: 8 }),
    lump([0, 0.2, 0.045], [0.068, 0.068, 0.072], FEATHERS, {
      ...{ sides: 12, rings: 8 },
    }),
    ...[-0.01, 0.04, 0.085].map((z, i) =>
      lump([0, 0.275 - 0.008 * i, z], [0.017, 0.042, 0.03], RED),
    ),
    lump([0, 0.192, 0.13], [0.022, 0.018, 0.05], YELLOW),
    lump([0, 0.135, 0.1], [0.018, 0.035, 0.018], RED),
    ...SIDES.flatMap((side) => {
      const sign = signOf(side)
      return [
        lump([sign * 0.052, 0.215, 0.085], [0.014, 0.022, 0.022], WHITE),
        lump([sign * 0.061, 0.215, 0.092], [0.01, 0.013, 0.013], BLACK),
      ]
    }),
  ])

/** One of her legs, down from her hip. */
export const henLeg = () => {
  const foot = 0.012 - HIP.y
  return join([
    rod(
      [
        [0, 0.02, 0],
        [0, foot, 0.005],
      ],
      ...([0.014, YELLOW, 1] as const),
    ),
    ...[-0.6, 0, 0.6].map((turn) =>
      rod(
        [
          [0, foot, 0],
          [0.08 * Math.sin(turn), foot, 0.08 * Math.cos(turn)],
        ],
        ...([0.011, YELLOW, 1] as const),
      ),
    ),
  ])
}

export const eggShape = () =>
  join([lump([0, 0.1, 0], [0.1, 0.1, 0.135], EGG, { sides: 14, rings: 10 })])

/** A broken one: the white that has run, the yolk, and both halves of the shell. */
export const yolkShape = () =>
  join([
    lump([0, 0.006, 0], [0.27, 0.014, 0.2], WHITE, { sides: 18, rings: 6 }),
    lump([-0.16, 0.006, 0.09], [0.13, 0.013, 0.1], WHITE, { sides: 12 }),
    lump([0.05, 0.02, 0.01], [0.1, 0.04, 0.1], YOLK, { sides: 14, rings: 8 }),
    lump([-0.17, 0.03, -0.08], [0.06, 0.045, 0.05], EGG, { tilt: 0.5 }),
    lump([0.24, 0.03, 0.1], [0.05, 0.04, 0.06], EGG, { tilt: -0.6 }),
  ])
