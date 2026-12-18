import { TorusGeometry, type BufferGeometry } from "three"
import type { Rect } from "@/src/sim/world"
import {
  ball,
  block,
  cover,
  join,
  paint,
  POLISHED,
  post,
  type Area,
} from "./shapes"

/*
 * What players use and look after, in a shape for each state it can be in.
 */

const WOOD = 0x8a5138
const SHEET = 0xfdf9f0
const PILLOW = 0xffffff
const BLANKET = 0x3f8f86
const BLANKET_LIGHT = 0x57a79c
const WATER = 0x4aa3df
const WATER_LIGHT = 0xa6dcff
const STEEL = 0xaab4bd
const BRASS = 0xf6c445

/** The shape turned about a spot on the floor, in radians. */
const turned = (
  shape: BufferGeometry,
  { x, z }: Readonly<{ x: number; z: number }>,
  angle: number,
) => shape.translate(-x, 0, -z).rotateY(angle).translate(x, 0, z)

/** The frame and mattress of a bed, with its head to the north. */
const bedFrame = ({ x, z, width, depth }: Area) => [
  block(
    { x: x + 0.04, z: z + 0.02, width: width - 0.08, depth: 0.12 },
    0,
    1.05,
    WOOD,
  ),
  block(
    { x: x + 0.04, z: z + depth - 0.14, width: width - 0.08, depth: 0.12 },
    0,
    0.5,
    WOOD,
  ),
  block(
    { x: x + 0.1, z: z + 0.1, width: width - 0.2, depth: depth - 0.2 },
    0.12,
    0.2,
    WOOD,
  ),
  block(
    { x: x + 0.12, z: z + 0.14, width: width - 0.24, depth: depth - 0.28 },
    0.28,
    0.26,
    SHEET,
    0.08,
  ),
]

const pillow = (x: number, z: number) =>
  block({ x, z, width: 0.68, depth: 0.42 }, 0.52, 0.16, PILLOW, 0.08)

/** A quilt is stitched in a lattice, and the linen under it is plain. */
const quilt = (shape: BufferGeometry) => cover(shape, "sprigs", 0)

/** Smooth: the blanket pulled up and folded over, and two straight pillows. */
export const madeBed = (area: Area) => {
  const { x, z, width, depth } = area
  return join([
    ...bedFrame(area),
    pillow(x + 0.24, z + 0.2),
    pillow(x + width - 0.92, z + 0.2),
    quilt(
      block(
        { x: x + 0.06, z: z + 0.95, width: width - 0.12, depth: depth - 1.1 },
        ...([0.2, 0.4, BLANKET, 0.07] as const),
      ),
    ),
    block(
      { x: x + 0.05, z: z + 0.72, width: width - 0.1, depth: 0.3 },
      0.24,
      0.385,
      SHEET,
      0.06,
    ),
  ])
}

/** The sheet bare, pillows astray, and the blanket in a heap off one side. */
export const unmadeBed = (area: Area) => {
  const { x, z, width, depth } = area
  const heap = { x: x + width - 0.5, z: z + depth - 0.6 }
  return join([
    ...bedFrame(area),
    turned(pillow(x + 0.3, z + 0.3), { x: x + 0.64, z: z + 0.51 }, 0.5),
    turned(pillow(x + 1.0, z + 0.62), { x: x + 1.34, z: z + 0.83 }, -0.9),
    ...[
      ball(heap, 0.58, 0.42, BLANKET, 0.55),
      ball(
        { x: heap.x - 0.42, z: heap.z + 0.14 },
        0.56,
        0.32,
        BLANKET_LIGHT,
        0.55,
      ),
      ball(
        { x: heap.x + 0.1, z: heap.z - 0.42 },
        0.58,
        0.28,
        BLANKET_LIGHT,
        0.6,
      ),
      turned(
        block(
          { x: heap.x + 0.26, z: heap.z - 0.45, width: 0.26, depth: 0.75 },
          0.06,
          0.5,
          BLANKET,
          0.1,
        ),
        heap,
        0.12,
      ),
    ].map(quilt),
  ])
}

/** A flat round patch, stretched to `width` by `depth`. */
const patch = (
  { x, z, width, depth }: Area,
  thickness: number,
  color: number,
) =>
  ball({ x: 0, z: 0 }, 0, 0.5, color, thickness)
    .scale(width, 1, depth)
    .translate(x + width / 2, 0, z + depth / 2)

/** Water spread over the floor under a leak. */
export const puddle = ({ x, z, width, depth }: Area) =>
  join([
    patch({ x, z, width: width * 0.8, depth }, 0.05, WATER),
    patch(
      {
        x: x + width * 0.35,
        z: z + 0.05,
        width: width * 0.65,
        depth: depth * 0.85,
      },
      0.052,
      WATER,
    ),
    patch(
      {
        x: x + width * 0.32,
        z: z + depth * 0.3,
        width: width * 0.36,
        depth: depth * 0.4,
      },
      0.07,
      WATER_LIGHT,
    ),
  ])

/** How high the water in a bucket is, in tiles. */
export const BUCKET_WATER = 0.51

/** A bucket under a leak, with water in it and none on the floor. */
export const bucket = ({ x, z, width, depth }: Area) => {
  const middle = { x: x + width / 2, z: z + depth / 2 }
  const rim = (height: number, radius: number) =>
    paint(
      new TorusGeometry(radius, 0.03, 8, 28)
        .rotateX(Math.PI / 2)
        .translate(middle.x, height, middle.z),
      0xdfe6ea,
    )
  return join([
    post(middle, 0.27, 0.36, 0, 0.5, STEEL),
    post(middle, 0.32, 0.32, BUCKET_WATER - 0.02, 0.02, WATER),
    rim(0.5, 0.36),
    rim(0.28, 0.325),
  ])
}

/** A drop of water, around its middle. */
export const drop = () =>
  join([
    ball({ x: 0, z: 0 }, 0, 0.08, WATER_LIGHT, 1.2),
    post({ x: 0, z: 0 }, 0.065, 0.005, 0.03, 0.2, WATER_LIGHT),
  ])

/** Muddy footprints in a patch of mud, around its middle. */
export const mudPatch = ({ width, height }: Rect, unitsPerTile: number) => {
  const [across, along] = [width / unitsPerTile, height / unitsPerTile]
  const blob = (
    [x, z, w, d]: readonly [number, number, number, number],
    thickness: number,
    color: number,
  ) =>
    patch(
      { x: x * across, z: z * along, width: w * across, depth: d * along },
      thickness,
      color,
    )
  return join([
    blob([-0.5, -0.5, 0.7, 0.75], 0.05, 0x5b3a24),
    blob([-0.15, -0.3, 0.65, 0.8], 0.052, 0x5b3a24),
    blob([-0.4, -0.35, 0.35, 0.4], 0.08, 0x452a19),
    blob([0.02, -0.08, 0.35, 0.4], 0.08, 0x452a19),
  ])
}

/** In the order of the world's guest rooms: for each key and behind its hook. */
export const KEY_COLORS = [0xe8664d, 0x2fa8a0, 0x9a6fc4, 0x6f9e3f]

/** A big brass key with a coloured tag, hanging from its middle, facing south. */
export const keyShape = (color: number) =>
  join([
    ...[
      paint(new TorusGeometry(0.1, 0.035, 10, 24), BRASS),
      block(
        { x: -0.03, z: -0.03, width: 0.06, depth: 0.06 },
        -0.42,
        0.34,
        BRASS,
        0,
      ),
      block(
        { x: 0, z: -0.03, width: 0.14, depth: 0.06 },
        -0.42,
        0.06,
        BRASS,
        0,
      ),
      block(
        { x: 0, z: -0.03, width: 0.11, depth: 0.06 },
        -0.32,
        0.06,
        BRASS,
        0,
      ),
    ].map((shape) => cover(shape, "plain", POLISHED)),
    block({ x: -0.2, z: -0.02, width: 0.15, depth: 0.05 }, -0.3, 0.22, color),
  ])

/** A board on a wall that faces south, with a hook on a plate for each key. */
export const keyRack = (
  hooks: readonly Readonly<{
    x: number
    y: number
    z: number
    color: number
  }>[],
) => {
  const left = Math.min(...hooks.map(({ x }) => x)) - 0.45
  const right = Math.max(...hooks.map(({ x }) => x)) + 0.45
  const [{ y, z }] = hooks
  return join([
    block(
      { x: left, z: z - 0.1, width: right - left, depth: 0.14 },
      y - 0.6,
      0.95,
      0x6b3f2c,
    ),
    ...hooks.flatMap(({ x, color }) => [
      block(
        { x: x - 0.3, z: z - 0.05, width: 0.6, depth: 0.11 },
        y - 0.52,
        0.78,
        0xf6e7cb,
      ),
      block(
        { x: x - 0.3, z: z - 0.05, width: 0.6, depth: 0.12 },
        y + 0.17,
        0.09,
        color,
      ),
      post({ x: 0, z: 0 }, 0.03, 0.03, 0, 0.14, 0x4a3a33)
        .rotateX(Math.PI / 2)
        .translate(x, y + 0.07, z),
    ]),
  ])
}
