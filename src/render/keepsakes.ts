import type { BufferGeometry } from "three"
import type { StoryThing } from "@/src/sim/keepsakes"
import { ball, block, glazed, join, spindle } from "@/src/shared/render/shapes"

/*
 * What is left in the inn in a story: see keepsakes.ts in src/sim. Each stands
 * on the floor with its middle at the origin, neatly, as nothing that was lost does.
 */

const MIDDLE = { x: 0, z: 0 }
const CREAM = 0xfdf3dc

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

const SHAPES: Readonly<Record<StoryThing, () => BufferGeometry[]>> = {
  casserole,
}

export const keepsakeShape = (kind: StoryThing): BufferGeometry =>
  join(SHAPES[kind]())
