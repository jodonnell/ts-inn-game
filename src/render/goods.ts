import type { BufferGeometry } from "three"
import type { GoodKind } from "@/src/sim/goods"
import {
  BRASS,
  WALNUT,
  ball,
  block,
  glazed,
  join,
  polished,
  post,
  rod,
  spindle,
  varnished,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * The good things of the inn, which the bank's valuer is after: see goods.ts in src/sim.
 * Each stands with the middle of its foot at the origin, and looks dear.
 */

const MIDDLE = { x: 0, z: 0 }
const area = (width: number, depth: number, x = 0, z = 0) => ({
  ...{ x: x - width / 2, z: z - depth / 2, width, depth },
})
const turned = (profile: readonly Corner[], color: number) =>
  spindle(MIDDLE, profile, color, 20)

/** For a mantelpiece, with a white face to the south. */
const goldClock = () => [
  polished(block(area(0.44, 0.24), 0, 0.07, BRASS)),
  polished(block(area(0.34, 0.18), 0.07, 0.34, BRASS)),
  polished(ball(MIDDLE, 0.43, 0.1, BRASS)),
  post(MIDDLE, 0.12, 0.12, -0.01, 0.02, 0xfdfaf2)
    .rotateX(Math.PI / 2)
    .translate(0, 0.25, 0.09),
  block(area(0.018, 0.012, 0, 0.106), 0.25, 0.085, 0x2b2f35, 0),
  block(area(0.065, 0.012, 0.03, 0.106), 0.243, 0.016, 0x2b2f35, 0),
]

const vase = () => [
  glazed(
    turned(
      [
        ...([
          [0, 0],
          [0.1, 0],
          [0.12, 0.04],
        ] as const),
        ...([
          [0.21, 0.25],
          [0.17, 0.42],
          [0.07, 0.5],
        ] as const),
        ...([
          [0.12, 0.6],
          [0.1, 0.6],
          [0.05, 0.5],
        ] as const),
      ],
      0x2f62b5,
    ),
  ),
  glazed(
    turned(
      [
        [0.203, 0.22],
        [0.216, 0.25],
        [0.2, 0.31],
      ],
      0xfdfaf2,
    ),
  ),
]

/** With three arms, and a candle in each. */
const candlestick = () => [
  polished(
    turned(
      [
        [0, 0],
        [0.15, 0],
        [0.13, 0.04],
        [0.035, 0.07],
        [0.03, 0.25],
        [0.055, 0.3],
        [0.03, 0.35],
        [0.05, 0.47],
      ],
      0xd8dce0,
    ),
  ),
  polished(
    rod(
      [
        [-0.2, 0.44, 0],
        [-0.13, 0.33, 0],
        [0, 0.3, 0],
        [0.13, 0.33, 0],
        [0.2, 0.44, 0],
      ],
      ...([0.02, 0xd8dce0] as const),
    ),
  ),
  ...[-0.2, 0, 0.2].map((x) =>
    post({ x, z: 0 }, 0.03, 0.028, 0.44, 0.2, 0xfaf0d6),
  ),
]

/** Of somebody whom nobody remembers. */
const bust = () => {
  const marble = 0xf1efe9
  return [
    varnished(block(area(0.3, 0.26), 0, 0.12, WALNUT.body)),
    glazed(
      turned(
        [
          [0.07, 0.12],
          [0.08, 0.18],
          [0.19, 0.26],
          [0.17, 0.34],
          [0.065, 0.38],
          [0.06, 0.45],
        ],
        marble,
      ),
    ),
    glazed(ball(MIDDLE, 0.55, 0.125, marble, 1.2)),
    glazed(ball({ x: 0, z: 0.125 }, 0.54, 0.03, marble)),
  ]
}

/** With its horn up and to the south. */
const gramophone = () => [
  varnished(block(area(0.4, 0.34), 0, 0.17, WALNUT.front)),
  post(MIDDLE, 0.15, 0.15, 0.17, 0.02, 0x2b2f35),
  polished(
    spindle(
      MIDDLE,
      [
        [0.02, 0],
        [0.035, 0.16],
        [0.08, 0.3],
        [0.2, 0.42],
        [0.06, 0.3],
      ],
      BRASS,
      18,
    )
      .rotateX(0.7)
      .translate(0, 0.2, -0.12),
  ),
]

const SHAPES: Readonly<Record<GoodKind, () => BufferGeometry[]>> = {
  ...{ goldClock, vase, candlestick, bust, gramophone },
}

export const goodShape = (kind: GoodKind): BufferGeometry =>
  join(SHAPES[kind]())
