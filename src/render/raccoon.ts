import type { BufferGeometry } from "three"
import { closed, lying, through, tint } from "./animals"
import { lump } from "@/src/shared/render/bodies"
import { smooth } from "@/src/shared/render/easing"
import {
  EAR,
  EYES,
  goWith,
  HEAD,
  HEAD_SIZE,
  LEG,
  legOf,
  NOSE_AT,
  placeOf,
  TAIL,
  TAILS,
} from "./mouse"
import { PAWS, TAIL_PARTS, type Paw } from "./mouseMoves"
import { cover, join, mixed, rod } from "@/src/shared/render/shapes"
import { SIDES, signOf } from "@/src/shared/render/stance"

/*
 * A raccoon. It has the joints of the mouse, and so moves like it, but a shape of its own:
 * stout, with a mask, and rings round a thick tail.
 */

const FUR = 0x8d8a90
const BELLY = 0xb9b3ae
const PALE = 0xf2ece0
const DARK = 0x2b2729
const WHITE = 0xfffaf0

const body = () =>
  goWith(
    tint(
      lying(
        [
          [-0.215, 0.11, 0, 0],
          [-0.2, 0.115, 0.07, 0.066],
          [-0.145, 0.132, 0.128, 0.112],
          [-0.06, 0.138, 0.138, 0.12],
          [0.035, 0.138, 0.115, 0.106],
          [0.105, 0.142, 0.08, 0.08],
          [0.13, 0.145, 0, 0],
        ],
        [12, 9],
        FUR,
      ),
      (_, y) => mixed(BELLY, FUR, smooth((y - 0.05) / 0.06)),
    ),
    "body",
  )

const inHead = (shape: BufferGeometry) =>
  shape.scale(HEAD_SIZE, HEAD_SIZE, HEAD_SIZE).translate(0, HEAD.y, HEAD.z)

/** What colour its face is: a dark mask with pale fur over and under it. */
const faceAt = (x: number, y: number, z: number) => {
  if (z < 0.005) return FUR
  if (z > 0.085) return PALE
  if (y > 0.066) return Math.abs(x) < 0.014 ? DARK : PALE
  if (y > 0.008) return DARK
  return PALE
}

const head = () => {
  const skull = tint(
    lying(
      [
        [-0.105, 0.005, 0, 0],
        [-0.095, 0.005, 0.06, 0.05],
        [-0.045, 0.012, 0.115, 0.092],
        [0.015, 0.008, 0.118, 0.09],
        [0.065, -0.01, 0.078, 0.06],
        [0.11, -0.024, 0.042, 0.036],
        [0.15, -0.03, 0.024, 0.022],
        [0.162, -0.032, 0, 0],
      ],
      [18, 16],
      FUR,
    ),
    faceAt,
  )
  const ears = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      lump([0, 0.036, 0], [0.05, 0.056, 0.024], FUR, { sides: 8, rings: 6 }),
      lump([0, 0.036, 0.016], [0.032, 0.038, 0.013], PALE, {
        ...{ sides: 6, rings: 6 },
      }),
    ].map((shape) =>
      goWith(
        inHead(
          shape
            .rotateY(sign * 0.35)
            .rotateZ(sign * -0.45)
            .translate(sign * EAR.x, EAR.y, EAR.z),
        ),
        `${side}Ear`,
      ),
    )
  })
  const eyes = SIDES.flatMap((side) => {
    const sign = signOf(side)
    return [
      cover(
        lump([0, 0, 0.012], [0.026, 0.029, 0.02], WHITE, {
          ...{ sides: 8, rings: 6 },
        }),
        "plain",
        0.7,
      ),
      lump([-sign * 0.003, 0, 0.0265], [0.015, 0.018, 0.008], DARK, {
        ...{ sides: 8, rings: 5 },
      }),
    ].map((shape) =>
      goWith(
        inHead(
          shape
            .rotateX(-0.3)
            .rotateY(sign * 0.38)
            .translate(sign * (EYES.x + 0.006), EYES.y - 0.012, EYES.z + 0.012),
        ),
        "eyes",
      ),
    )
  })
  const nose = cover(
    lump(
      [0, NOSE_AT.y + 0.006, NOSE_AT.z - 0.004],
      [0.022, 0.017, 0.016],
      DARK,
      {
        ...{ sides: 8, rings: 5 },
      },
    ),
    "plain",
    0.7,
  )
  return [
    goWith(inHead(skull), "head"),
    ...[...ears, ...eyes],
    goWith(inHead(nose), "nose"),
  ]
}

/** How many dark rings its tail has. The last is its tip. */
const RINGS = 5
/** Straight out behind it. */
const tail = () => {
  const { y, z, long } = TAIL
  const widthAt = through([[0.03], [0.055], [0.066], [0.064], [0.05], [0]])
  const shape = closed(
    8,
    4 * RINGS,
    (round, v) => {
      const [wide] = widthAt(v)
      return [
        Math.cos(round) * wide,
        y + 0.02 + Math.sin(round) * wide,
        z + 0.02 - (long + 0.02) * v,
      ]
    },
    FUR,
  )
  const farAlong = (back: number) => Math.max(0, (z - back) / long)
  return goWith(
    tint(shape, (_, __, back) =>
      (farAlong(back) * RINGS) % 1 > 0.45 || farAlong(back) > 0.95
        ? DARK
        : BELLY,
    ),
    "tail0",
    (_, __, back) => {
      const at = farAlong(back) * TAIL_PARTS
      const part = Math.min(TAIL_PARTS - 1, Math.floor(at))
      return [TAILS[part], TAILS[part + 1], smooth(at - part)]
    },
  )
}

const leg = (paw: Paw) => {
  const { x, z } = placeOf(paw)
  const long = paw.endsWith("Hind") ? 0.058 : 0.044
  const foot = lump([x, 0.02, z + long * 0.5], [0.034, 0.02, long], DARK, {
    ...{ sides: 8, rings: 5 },
  })
  const shank = rod(
    [
      [x, LEG.ankle, z],
      [x, LEG.top, z],
    ],
    ...([0.029, DARK, 1] as const),
  )
  return [goWith(foot, paw), goWith(shank, legOf(paw))]
}

/** For every raccoon there is. It has to be disposed of by who made it. */
export const makeRaccoonShape = () =>
  join([body(), ...head(), tail(), ...PAWS.flatMap(leg)])
