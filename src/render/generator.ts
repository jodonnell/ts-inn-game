import type { BufferGeometry } from "three"
import {
  ball,
  block,
  glazed,
  IRON,
  polished,
  rod,
  varnished,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The generator in the lean-to, with a glass tube at its front that shows how much is in its
 * tank, and the pallet in the supply closet that cans for it stand on. What is in the tube, and
 * the cans, are up to who knows of any fuel.
 */

const [OLIVE, STEEL, PINE] = [0x7a8a5a, 0x8f979c, 0xb98a55]
const PALE = 0xdfe6e4
/** From the floor up: its feet, the engine, and the tank on top of that. */
const FEET = 0.1
const ENGINE = 0.52
const TANK = 0.3
/** Its exhaust ends there, as the walls do. */
const HIGHEST = 1.7

/** Where the fuel in the tube is, from its bottom up to a full one, for who draws it. */
export const tubeOf = ({ x, z, width, depth }: Area) => ({
  area: { x: x + 0.72 * width, z: z + depth - 0.05, width: 0.09, depth: 0.03 },
  bottom: 0.2,
  height: 0.62,
})
/** Where its light is, which is on while it runs. */
export const pilotOf = ({ x, z, width, depth }: Area) => ({
  ...{ x: x + 0.9 * width, z: z + depth - 0.06 },
  up: 0.52,
})

export const generator = (area: Area): BufferGeometry[] => {
  const { x, z, width, depth } = area
  const front = z + depth - 0.08
  const body = { x: x + 0.05, z: z + 0.06, width: width - 0.1 }
  const { area: tube, bottom, height } = tubeOf(area)
  const pipe = x + 0.16 * width
  return [
    ...[body.x + 0.04, body.x + body.width - 0.16].map((left) =>
      block(
        { ...body, x: left, width: 0.12, depth: depth - 0.18 },
        0,
        FEET,
        IRON,
      ),
    ),
    glazed(block({ ...body, depth: depth - 0.14 }, FEET, ENGINE, OLIVE, 0.05)),
    glazed(
      block(
        { ...body, z: z + 0.1, depth: depth - 0.26 },
        ...([FEET + ENGINE, TANK, OLIVE, 0.08] as const),
      ),
    ),
    // What it breathes through
    ...[0, 1, 2, 3, 4].map((i) =>
      block(
        { x: x + 0.18 + i * 0.11, z: front, width: 0.055, depth: 0.02 },
        ...([0.2, 0.32, IRON, 0] as const),
      ),
    ),
    // The back of the tube, and a clasp at both ends
    block({ ...tube, z: front, depth: 0.02 }, bottom, height, PALE, 0),
    ...[bottom - 0.03, bottom + height].map((up) =>
      polished(
        block(
          { ...tube, x: tube.x - 0.02, z: front, width: 0.13 },
          ...([up, 0.03, STEEL, 0] as const),
        ),
      ),
    ),
    // The cap of its tank
    polished(
      ball({ x: x + 0.5 * width, z: z + 0.45 * depth }, 0.93, 0.08, STEEL, 0.5),
    ),
    // Its exhaust goes up, and out through the roof.
    polished(
      rod(
        [
          [pipe, 0.85, z + 0.3],
          [pipe, HIGHEST, z + 0.3],
        ],
        ...([0.05, STEEL] as const),
      ),
    ),
  ]
}

const HIGH = 0.12

/** Two boards along the wall at its left, and slats across them. */
export const pallet = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const slats = 6
  const each = depth / slats
  return [
    ...[x + 0.06, x + width - 0.14].map((at) =>
      varnished(
        block({ x: at, z, width: 0.08, depth }, 0, HIGH - 0.03, PINE, 0),
        true,
      ),
    ),
    ...Array.from({ length: slats }, (_, i) =>
      varnished(
        block(
          { x, z: z + (i + 0.1) * each, width, depth: 0.8 * each },
          ...([HIGH - 0.03, 0.03, PINE, 0] as const),
        ),
      ),
    ),
  ]
}

/** How many cans stand on the pallet, one before the other. */
const CANS = 4
/** Where each stands on it. */
export const placesOnPallet = ({ x, z, width, depth }: Area) => {
  const each = depth / CANS
  return Array.from({ length: CANS }, (_, i) => ({
    area: {
      ...{ x: x + 0.12 * width, z: z + (i + 0.2) * each },
      ...{ width: 0.76 * width, depth: 0.6 * each },
    },
    bottom: HIGH,
  }))
}
