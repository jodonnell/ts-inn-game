import type { BufferGeometry } from "three"
import {
  block,
  glazed,
  IRON,
  polished,
  rod,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The scrubber in the lean-to: a tall steel cabinet that air goes through, with a round hole at
 * its front for a fan, and a drawer below for what stays in it. Its fan and its lamp are up to
 * who knows whether it runs.
 */

const [ENAMEL, STEEL, DARK] = [0x8fa3a0, 0x8f979c, 0x1d2226]
const FEET = 0.08
/** How high its cabinet is. */
export const TOP_OF_SCRUBBER = 1.42
const HIGH = TOP_OF_SCRUBBER
/** The bars before the fan. */
const BARS = 5

/** Where its fan is, and how large, for who draws it. */
export const fanOf = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.46 * width, up: 1.08, z: z + depth - 0.1 },
  radius: 0.27,
})
/** And its lamp. */
export const lampOf = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.87 * width, z: z + depth - 0.07 },
  up: 1.24,
})
/** What is under its drawer, on the floor before it. */
export const drawerOf = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.5 * width, z: z + depth - 0.05 },
  up: 0.42,
})

const ring = (area: Area): BufferGeometry => {
  const { x, up, z, radius } = fanOf(area)
  const around = Array.from({ length: 17 }, (_, i) => {
    const turn = (i / 16) * 2 * Math.PI
    return [
      x + (radius + 0.03) * Math.cos(turn),
      up + (radius + 0.03) * Math.sin(turn),
      z + 0.02,
    ] as const
  })
  return polished(rod(around, 0.022, STEEL, 32))
}

export const scrubber = (area: Area): BufferGeometry[] => {
  const { x, z, width, depth } = area
  const fan = fanOf(area)
  const body = { x: x + 0.04, z: z + 0.04, width: width - 0.08 }
  const front = z + depth - 0.12
  const drawer = drawerOf(area)
  return [
    ...[body.x + 0.03, body.x + body.width - 0.13].map((left) =>
      block(
        { ...body, x: left, width: 0.1, depth: depth - 0.2 },
        ...([0, FEET, IRON] as const),
      ),
    ),
    glazed(
      block(
        { ...body, depth: depth - 0.16 },
        ...([FEET, HIGH, ENAMEL, 0.05] as const),
      ),
    ),
    // The dark behind the fan
    block(
      {
        ...{ x: fan.x - fan.radius, z: front - 0.02 },
        ...{ width: 2 * fan.radius, depth: 0.025 },
      },
      ...([fan.up - fan.radius, 2 * fan.radius, DARK, 0] as const),
    ),
    ring(area),
    ...Array.from({ length: BARS }, (_, i) => {
      const off = ((i + 1) / (BARS + 1) - 0.5) * 2 * fan.radius
      const half = Math.sqrt(fan.radius ** 2 - off ** 2)
      return rod(
        [
          [fan.x - half, fan.up + off, fan.z + 0.035],
          [fan.x + half, fan.up + off, fan.z + 0.035],
        ],
        ...([0.009, STEEL] as const),
      )
    }),
    // Its drawer, with a handle
    glazed(
      block(
        { x: x + 0.14 * width, z: front, width: 0.72 * width, depth: 0.035 },
        ...([drawer.up - 0.16, 0.3, STEEL, 0.015] as const),
      ),
    ),
    polished(
      rod(
        [
          [drawer.x - 0.14, drawer.up, front + 0.03],
          [drawer.x - 0.12, drawer.up, front + 0.07],
          [drawer.x + 0.12, drawer.up, front + 0.07],
          [drawer.x + 0.14, drawer.up, front + 0.03],
        ],
        ...([0.014, IRON] as const),
      ),
    ),
    // Where the air goes on from it, into the wall
    polished(
      rod(
        [
          [x + 0.7 * width, HIGH, z + 0.4 * depth],
          [x + 0.7 * width, 1.6, z + 0.4 * depth],
          [x + 0.1, 1.62, z + 0.4 * depth],
        ],
        ...([0.09, STEEL, 12] as const),
      ),
    ),
  ]
}
