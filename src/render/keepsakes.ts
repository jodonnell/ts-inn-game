import type { BufferGeometry } from "three"
import type { StoryThing } from "@/src/sim/keepsakes"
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
  varnished,
} from "@/src/shared/render/shapes"

/*
 * What is left in the inn in a story: see keepsakes.ts in src/sim. Each stands
 * on the floor with its middle at the origin, neatly, as nothing that was lost does.
 */

const MIDDLE = { x: 0, z: 0 }
const CREAM = 0xfdf3dc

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

const SHAPES: Readonly<Record<StoryThing, () => BufferGeometry[]>> = {
  ...{ earring, umbrella, casserole, suitcase },
}

export const keepsakeShape = (kind: StoryThing): BufferGeometry =>
  join(SHAPES[kind]())
