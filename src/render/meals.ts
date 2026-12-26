import type { BufferGeometry } from "three"
import type { MenuId } from "@/src/sim/state"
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
} from "./shapes"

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

/** What stands on the counter for each, around the middle of its top. */
export const BOUGHT: Readonly<Record<MenuId, () => BufferGeometry>> = {
  juice: () => join(juicer()),
}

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
