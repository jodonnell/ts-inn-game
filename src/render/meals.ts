import type { BufferGeometry } from "three"
import type { Cooked, MenuId } from "@/src/sim/state"
import {
  ball,
  block,
  glazed,
  IRON,
  join,
  polished,
  spindle,
  type Area,
  type Corner,
  type Spot,
} from "@/src/shared/render/shapes"
import { soupPlace } from "./soup"
import { warmerShape } from "./warmer"

/*
 * What is bought for the kitchen's menu, as it stands on the counter along its front, and
 * what is made with it. How it goes is in menuView.ts.
 */

/** How high the counter is, and how far its middle is from the north of its area. */
const [TOP, MIDDLE] = [0.82, 0.38]
const CHROME = 0xc9cdd0
const ORANGE = 0xf28a1c

/** The middle of the top of a piece of the counter. */
export const middleOnTop = ({ x, z, width }: Area) => ({
  ...{ x: x + width / 2, y: TOP, z: z + MIDDLE },
})

const GLASS = { radius: 0.062, height: 0.2 }

/** A glass of juice, standing on its foot at this height. */
export const glassOfJuice = (spot: Spot, up: number): BufferGeometry[] => [
  spindle(
    spot,
    [
      [0, up],
      [0.8 * GLASS.radius, up],
      [GLASS.radius, up + GLASS.height],
      [GLASS.radius - 0.012, up + GLASS.height],
      [GLASS.radius - 0.014, up + 0.86 * GLASS.height],
      [0, up + 0.86 * GLASS.height],
    ],
    ...([ORANGE, 14] as const),
  ),
  // The clear rim over it, and a slice of orange on that
  spindle(
    spot,
    [
      [GLASS.radius + 0.002, up + 0.88 * GLASS.height],
      [GLASS.radius + 0.004, up + GLASS.height + 0.004],
    ],
    ...([0xe8f4f6, 14] as const),
  ),
  ball(
    { x: spot.x + GLASS.radius, z: spot.z },
    ...([up + GLASS.height, 0.04, 0xffb347] as const),
  ),
]

/** How far the press is from the middle of its counter. */
const PRESS = { x: 0.2 }
/** Where the glass stands under it, from the middle of the counter. */
export const UNDER_PRESS = { x: PRESS.x, y: 0.05, z: 0.08 }

/** A bowl of oranges, and a press with a dome over a glass. */
const juicer = (): BufferGeometry[] => {
  const bowl = { x: -0.3, z: 0.02 }
  const side: Corner[] = [
    [0.08, 0],
    [0.2, 0.1],
    [0.215, 0.1],
    [0.1, 0.0],
  ]
  return [
    glazed(spindle(bowl, side, ...([0x4f7d9c, 20] as const))),
    ...[
      [-0.08, -0.06],
      [0.08, -0.05],
      [0, 0.08],
    ].map(([x, z]) =>
      ball({ x: bowl.x + x, z: bowl.z + z }, 0.11, 0.085, ORANGE),
    ),
    ball(bowl, 0.21, 0.085, 0xf79a30),
    // Its foot, its column and what holds the dome
    polished(
      block(
        { x: PRESS.x - 0.16, z: -0.16, width: 0.32, depth: 0.34 },
        ...([0, 0.05, IRON, 0.02] as const),
      ),
    ),
    polished(
      block(
        { x: PRESS.x - 0.04, z: -0.15, width: 0.08, depth: 0.08 },
        ...([0.04, 0.6, 0xb5443a, 0.02] as const),
      ),
    ),
    polished(
      spindle(
        { x: PRESS.x, z: 0.06 },
        [
          [0.03, 0.31],
          [0.13, 0.4],
          [0.13, 0.42],
          [0, 0.42],
        ],
        ...([CHROME, 18] as const),
      ),
    ),
  ]
}

/** The part of the press that comes down, with its lever to the right. */
export const lever = (): BufferGeometry =>
  join([
    polished(
      spindle(
        { x: 0, z: 0.06 },
        [
          [0.12, 0.44],
          [0.1, 0.52],
          [0, 0.55],
        ],
        ...([0xb5443a, 18] as const),
      ),
    ),
    block(
      { x: 0, z: -0.02, width: 0.32, depth: 0.05 },
      ...([0.56, 0.045, CHROME, 0.015] as const),
    ),
    ball({ x: 0.33, z: 0.005 }, 0.585, 0.05, IRON),
  ]).translate(PRESS.x, 0, 0)

/** How high the skillet stands over the counter, and how far it is from the middle of that. */
export const ON_PLATE = { x: -0.06, y: 0.1, z: 0.02 }

/** An iron box with a ring to stand the skillet on, and a jug of batter beside it. */
const hotPlate = (): BufferGeometry[] => {
  const { x, y, z } = ON_PLATE
  return [
    glazed(
      block(
        { x: x - 0.36, z: z - 0.33, width: 0.72, depth: 0.66 },
        ...([0, y - 0.02, 0xe9dcc0, 0.03] as const),
      ),
    ),
    spindle(
      { x, z },
      [
        [0.26, y - 0.02],
        [0.26, y],
        [0, y],
      ],
      ...([0x3a3f44, 22] as const),
    ),
    ball({ x: x + 0.28, z: z + 0.32 }, 0.045, 0.035, 0xb5443a),
    glazed(
      spindle(
        { x: x + 0.52, z: z - 0.14 },
        [
          [0.07, 0],
          [0.1, 0.06],
          [0.065, 0.17],
          [0.085, 0.22],
          [0.07, 0.22],
          [0, 0.19],
        ],
        ...([0x7fa6bf, 16] as const),
      ),
    ),
    spindle(
      { x: x + 0.52, z: z - 0.14 },
      [
        [0.068, 0.2],
        [0, 0.202],
      ],
      ...([0xfbeec4, 14] as const),
    ),
  ]
}

const PANCAKE = {
  good: { face: 0xd68a2f, side: 0xf2cf88 },
  burnt: { face: 0x1c1410, side: 0x4a2a14 },
} as const

/** Four of them on a plate, not quite on top of each other, with butter and syrup. */
export const stackOfPancakes = (
  { x, z }: Spot,
  up: number,
  how: Cooked,
): BufferGeometry[] => {
  const { face, side } = PANCAKE[how]
  const thick = 0.036
  const layers = [0, 1, 2, 3].flatMap((i) => {
    const spot = {
      x: x + 0.014 * Math.cos(2.3 * i),
      z: z + 0.012 * Math.sin(2.3 * i),
    }
    const low = up + i * thick
    return [
      spindle(
        spot,
        [
          [0.13, low],
          [0.15, low + 0.4 * thick],
          [0.138, low + 0.9 * thick],
        ],
        ...([side, 20] as const),
      ),
      spindle(
        spot,
        [
          [0.14, low + 0.88 * thick],
          [0, low + thick],
        ],
        ...([face, 20] as const),
      ),
    ]
  })
  const top = up + 4 * thick
  if (how === "burnt") return layers
  return [
    ...layers,
    // Syrup, that has run down the front of it
    polished(ball({ x: x + 0.02, z: z + 0.02 }, top, 0.085, 0x7a2f0a, 0.1)),
    block(
      { x: x - 0.035, z: z - 0.03, width: 0.07, depth: 0.06 },
      ...([top, 0.035, 0xffe26a, 0.008] as const),
    ),
  ]
}

/**
 * What stands on the counter for each that has a place there, around the middle of its top. The
 * lamp goes by where trays are under it.
 */
export const BOUGHT = {
  juice: () => join(juicer()),
  pancakes: () => join(hotPlate()),
  soup: () => join(soupPlace()),
  warmer: (places) => join(warmerShape(places)),
} satisfies Partial<
  Record<MenuId, (places: readonly number[]) => BufferGeometry>
>
export type OnCounter = keyof typeof BOUGHT

/** The juice in the glass under the press, up from its foot: as high as that is full. */
export const juiceShape = (): BufferGeometry =>
  spindle(
    { x: 0, z: 0 },
    [
      [0, 0],
      [0.8 * GLASS.radius, 0],
      [GLASS.radius, GLASS.height],
      [0, GLASS.height],
    ],
    ...([ORANGE, 14] as const),
  )
