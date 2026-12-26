import type { BufferGeometry } from "three"
import type { Kept } from "@/src/sim/keepsakes"
import {
  ball,
  block,
  BRASS,
  glazed,
  join,
  MAHOGANY,
  polished,
  rod,
  spindle,
  surface,
  turnedSouth,
  varnished,
  WALNUT,
} from "@/src/shared/render/shapes"

/*
 * What Priscilla Oake gives away, and wants back, and the box that somebody leaves on the
 * desk: see keepsakes.ts and mothersBox.ts in src/sim. Each stands
 * on the floor with its middle at the origin, neatly, as nothing that was lost does.
 */

const MIDDLE = { x: 0, z: 0 }
const CREAM = 0xfdf3dc
const ROSE = 0xd9647e
const LILAC = 0x9a7fc4
const DARK = 0x2b2320

/** Round-bellied, with a spout, a handle and a rose on it. */
const teapot = () => [
  glazed(
    spindle(
      MIDDLE,
      [
        ...([
          [0, 0],
          [0.1, 0],
          [0.17, 0.06],
          [0.2, 0.14],
        ] as const),
        ...([
          [0.17, 0.23],
          [0.09, 0.28],
          [0, 0.3],
        ] as const),
      ],
      ...([CREAM, 20] as const),
    ),
  ),
  glazed(ball(MIDDLE, 0.32, 0.035, ROSE)),
  glazed(ball({ x: 0.02, z: 0.17 }, 0.15, 0.055, ROSE)),
  glazed(
    rod(
      [
        [0.16, 0.1, 0],
        [0.27, 0.15, 0],
        [0.32, 0.26, 0],
      ],
      ...([0.028, CREAM] as const),
    ),
  ),
  glazed(
    rod(
      [
        [-0.16, 0.22, 0],
        [-0.29, 0.21, 0],
        [-0.28, 0.09, 0],
        [-0.17, 0.08, 0],
      ],
      ...([0.02, ROSE] as const),
    ),
  ),
]

/** Striped, with a ribbon round its lid. */
const hatbox = () => [
  ...[0, 1, 2].map((i) =>
    spindle(
      MIDDLE,
      [
        [0.21, i * 0.07],
        [0.21, (i + 1) * 0.07],
      ],
      ...([i === 1 ? CREAM : LILAC, 24] as const),
    ),
  ),
  spindle(
    MIDDLE,
    [
      [0.225, 0.19],
      [0.225, 0.26],
      [0, 0.262],
    ],
    ...([ROSE, 24] as const),
  ),
  ball({ x: -0.05, z: 0 }, 0.285, 0.05, CREAM, 0.6),
  ball({ x: 0.05, z: 0 }, 0.285, 0.05, CREAM, 0.6),
]

/** For a mantelpiece: it has stood still for years. */
const clock = () => [
  varnished(
    block(
      { x: -0.24, z: -0.1, width: 0.48, depth: 0.2 },
      ...([0, 0.06, MAHOGANY.dark, 0.01] as const),
    ),
  ),
  varnished(
    block(
      { x: -0.18, z: -0.08, width: 0.36, depth: 0.16 },
      ...([0.06, 0.34, MAHOGANY.front, 0.04] as const),
    ),
  ),
  polished(
    turnedSouth(
      [0, 0.24, 0.08],
      [
        [0.135, 0],
        [0.135, 0.02],
        [0.115, 0.022],
      ],
      ...([BRASS, 24] as const),
    ),
  ),
  turnedSouth(
    [0, 0.24, 0.08],
    [
      [0.118, 0.012],
      [0, 0.013],
    ],
    ...([CREAM, 24] as const),
  ),
  block(
    { x: -0.008, z: 0.094, width: 0.016, depth: 0.006 },
    ...([0.24, 0.09, DARK, 0] as const),
  ),
  block(
    { x: 0, z: 0.094, width: 0.065, depth: 0.006 },
    ...([0.232, 0.016, DARK, 0] as const),
  ),
  polished(ball(MIDDLE, 0.43, 0.04, BRASS)),
]

/** Of herself, much younger, in a gold frame. */
const portrait = () => {
  const [width, height, back] = [0.42, 0.52, -0.05]
  const face = (
    x: number,
    y: number,
    [wide, high]: readonly [number, number],
    color: number,
    out: number,
  ) =>
    surface(
      ...([14, 1] as const),
      (u, v) => {
        const [turn, far] = [2 * Math.PI * u, 1 - v]
        return [
          x + wide * Math.cos(turn) * far,
          y + high * Math.sin(turn) * far,
          back + 0.03 + out,
        ]
      },
      color,
    )
  return [
    polished(
      block(
        { x: -width / 2, z: back, width, depth: 0.05 },
        ...([0, height, BRASS, 0.02] as const),
      ),
    ),
    block(
      {
        x: -width / 2 + 0.05,
        z: back + 0.03,
        width: width - 0.1,
        depth: 0.025,
      },
      ...([0.05, height - 0.1, 0x4f6f64, 0] as const),
    ),
    face(0, 0.29, [0.1, 0.12], WALNUT.front, 0.028),
    face(0, 0.12, [0.12, 0.07], LILAC, 0.03),
    face(0, 0.28, [0.065, 0.085], 0xf3c9a5, 0.032),
  ]
}

/** With three arms, and candles that were never lit. */
const candlestick = () => {
  const candle = (x: number, foot: number) => [
    polished(
      spindle(
        { x, z: 0 },
        [
          [0.012, foot - 0.03],
          [0.045, foot],
          [0.03, foot + 0.01],
        ],
        ...([BRASS, 14] as const),
      ),
    ),
    spindle(
      { x, z: 0 },
      [
        [0.02, foot],
        [0.02, foot + 0.16],
        [0, foot + 0.17],
      ],
      ...([CREAM, 10] as const),
    ),
  ]
  return [
    polished(
      spindle(
        MIDDLE,
        [
          [0.13, 0],
          [0.12, 0.03],
          [0.03, 0.06],
          [0.022, 0.16],
          [0.035, 0.2],
          [0.018, 0.24],
          [0.018, 0.36],
        ],
        ...([BRASS, 18] as const),
      ),
    ),
    polished(
      rod(
        [
          [-0.17, 0.32, 0],
          [-0.12, 0.23, 0],
          [0, 0.21, 0],
          [0.12, 0.23, 0],
          [0.17, 0.32, 0],
        ],
        ...([0.016, BRASS] as const),
      ),
    ),
    ...[candle(-0.17, 0.33), candle(0, 0.37), candle(0.17, 0.33)].flat(),
  ]
}

/** A drop of green glass on a hoop, larger than life: one could look for it for a month. */
const earring = () => [
  polished(
    rod(
      [
        [-0.05, 0.03, -0.04],
        [0, 0.05, -0.09],
        [0.05, 0.03, -0.04],
        [0, 0.03, 0],
        [-0.05, 0.03, -0.04],
      ],
      ...([0.014, BRASS] as const),
    ),
  ),
  glazed(ball({ x: 0, z: 0.06 }, 0.045, 0.05, 0x2f9e6e)),
]

/** A long black one, furled, with a crook to hang it up by. */
const umbrella = () => [
  spindle(
    MIDDLE,
    [
      [0, 0],
      [0.014, 0.01],
      [0.02, 0.08],
      [0.062, 0.46],
      [0.03, 0.52],
      [0, 0.53],
    ],
    ...([0x22242c, 12] as const),
  ),
  varnished(
    rod(
      [
        [0, 0.5, 0],
        [0, 0.68, 0],
        [0.035, 0.735, 0],
        [0.085, 0.72, 0],
        [0.1, 0.66, 0],
      ],
      ...([0.017, MAHOGANY.front] as const),
    ),
  ),
]

/** Of brown card, tied up with string both ways, with a label for whose it is. */
const box = () => {
  const [width, depth, height] = [0.44, 0.36, 0.3]
  const around = { x: -width / 2, z: -depth / 2, width, depth }
  const string = (along: "x" | "z") => {
    const [wide, deep] =
      along === "x" ? [width + 0.012, 0.022] : [0.022, depth + 0.012]
    return block(
      { x: -wide / 2, z: -deep / 2, width: wide, depth: deep },
      ...([0, height + 0.012, CREAM, 0] as const),
    )
  }
  return [
    block(around, 0, height - 0.06, 0xb98a5b, 0.01),
    block(
      {
        x: -width / 2 - 0.01,
        z: -depth / 2 - 0.01,
        width: width + 0.02,
        depth: depth + 0.02,
      },
      ...([height - 0.07, 0.07, 0xc99b69, 0.01] as const),
    ),
    ...[string("x"), string("z")],
    ball({ x: -0.035, z: 0 }, height + 0.02, 0.035, CREAM, 0.6),
    ball({ x: 0.035, z: 0 }, height + 0.02, 0.035, CREAM, 0.6),
    block(
      { x: 0.05, z: depth / 2, width: 0.12, depth: 0.008 },
      ...([0.08, 0.08, CREAM, 0] as const),
    ),
  ]
}

/** A round dish with two ears and a lid with a knob, in a cloth, as it is hot. */
const casserole = () => [
  block(
    { x: -0.17, z: -0.17, width: 0.34, depth: 0.34 },
    ...([0, 0.02, 0xc9544a, 0] as const),
  ),
  glazed(
    spindle(
      MIDDLE,
      [
        [0, 0.02],
        [0.17, 0.02],
        [0.2, 0.06],
        [0.2, 0.17],
        [0.21, 0.18],
        [0.17, 0.215],
        [0.05, 0.235],
        [0, 0.235],
      ],
      ...([0x3f7fa8, 24] as const),
    ),
  ),
  glazed(ball(MIDDLE, 0.255, 0.03, CREAM)),
  ...[-0.23, 0.23].map((x) =>
    glazed(ball({ x, z: 0 }, 0.14, 0.04, 0x3f7fa8, 0.6)),
  ),
]

/** Small and tan, with worn corners, two straps and a handle. */
const suitcase = () => {
  const box = (width: number, depth: number) => ({
    ...{ x: -width / 2, z: -depth / 2, width, depth },
  })
  const [wide, deep, high] = [0.44, 0.15, 0.3]
  return [
    block(box(wide, deep), ...([0, high, 0xa5713f, 0.02] as const)),
    ...[-0.12, 0.12].map((x) =>
      block(
        {
          x: x - 0.016,
          z: -deep / 2 - 0.006,
          width: 0.032,
          depth: deep + 0.012,
        },
        ...([0, high + 0.006, 0x5a3a22, 0] as const),
      ),
    ),
    ...[-1, 1].map((side) =>
      polished(
        ball({ x: 0.05 * side, z: deep / 2 }, high - 0.07, 0.014, BRASS),
      ),
    ),
    varnished(
      rod(
        [
          [-0.07, high, 0],
          [-0.05, high + 0.045, 0],
          [0.05, high + 0.045, 0],
          [0.07, high, 0],
        ],
        ...([0.013, 0x5a3a22] as const),
      ),
    ),
  ]
}

const SHAPES: Readonly<Record<Kept, () => BufferGeometry[]>> = {
  ...{ teapot, hatbox, clock, portrait, silverCandlestick: candlestick },
  ...{ box, earring, umbrella, casserole, suitcase },
}

export const keepsakeShape = (kind: Kept): BufferGeometry =>
  join(SHAPES[kind]())
