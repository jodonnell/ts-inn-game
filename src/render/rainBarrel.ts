import type { BufferGeometry } from "three"
import {
  block,
  glazed,
  IRON,
  polished,
  post,
  rod,
  spindle,
  varnished,
  WALNUT,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The old cask at the wall to the street in the manager's room, which is made into a rain barrel's
 * tap: a stage puts new hoops round it, and a pipe through the wall to the barrel under the gutter
 * out there. The next one puts a filter on it, and a tube of glass that shows how much there is.
 */

const [PALE, STEEL, COPPER] = [0xdfe6e4, 0x9aa4a8, 0xb8703c]
/** From the floor up: what it stands on, and the cask. */
const [STAND, CASK] = [0.2, 0.66]
const TOP = STAND + CASK
const WIDE = 0.3

/** The middle of the cask. */
const middleOf = ({ x, z, width, depth }: Area) => ({
  x: x + 0.47 * width,
  z: z + 0.47 * depth,
})
/** How wide it is so far up it, from 0 to 1: a cask is widest in the middle. */
const wideAt = (share: number) => WIDE + 0.24 * share * (1 - share)

/** Where the water in the tube is, from its bottom up to a full one. */
export const levelTubeOf = (area: Area) => {
  const { x, z } = middleOf(area)
  return {
    area: { x: x - 0.045, z: z + WIDE + 0.075, width: 0.09, depth: 0.03 },
    bottom: STAND + 0.08,
    height: CASK - 0.14,
  }
}

/** The cask as it has always stood there, dry, with a stave gone and one hoop left. */
export const rainBarrel = (area: Area): BufferGeometry[] => {
  const at = middleOf(area)
  const { body, dark } = WALNUT
  const steps = [0, 0.25, 0.5, 0.75, 1]
  return [
    ...[-0.2, 0.12].map((off) =>
      varnished(
        block(
          { x: at.x + off, z: at.z - 0.27, width: 0.08, depth: 0.54 },
          ...([0, STAND, dark, 0.01] as const),
        ),
      ),
    ),
    varnished(
      spindle(
        at,
        [
          [0, STAND],
          ...steps.map((s) => [wideAt(s), STAND + s * CASK] as const),
          // Open at the top, down to the dark in it
          [WIDE - 0.04, TOP],
          [WIDE - 0.04, TOP - 0.05],
          [0, TOP - 0.05],
        ],
        ...([body, 20] as const),
      ),
      true,
    ),
    hoop(at, 0.16),
    // Where a stave is gone
    block(
      { x: at.x - 0.2, z: at.z + 0.27, width: 0.06, depth: 0.012 },
      ...([STAND + 0.3, 0.3, IRON, 0] as const),
    ),
  ]
}

const hoop = (at: Readonly<{ x: number; z: number }>, share: number) =>
  polished(
    spindle(
      at,
      [
        [wideAt(share), STAND + share * CASK - 0.025],
        [wideAt(share) + 0.014, STAND + share * CASK - 0.025],
        [wideAt(share) + 0.014, STAND + share * CASK + 0.025],
        [wideAt(share), STAND + share * CASK + 0.025],
      ],
      ...([STEEL, 20] as const),
    ),
  )

/** How thick its lid is. */
const LID = 0.04

/** What the first stage puts to it, up to so many of its three parts. */
export const mendedWith = (area: Area, parts: number): BufferGeometry[] => {
  const at = middleOf(area)
  const right = area.x + area.width - 0.04
  const all: readonly (() => BufferGeometry[])[] = [
    () => [
      // A new stave where one was gone, and hoops
      varnished(
        block(
          { x: at.x - 0.21, z: at.z + 0.262, width: 0.08, depth: 0.026 },
          ...([STAND + 0.26, 0.38, WALNUT.front, 0] as const),
        ),
        true,
      ),
      hoop(at, 0.5),
      hoop(at, 0.86),
    ],
    () => [
      varnished(post(at, WIDE + 0.015, WIDE + 0.015, TOP, LID, WALNUT.front)),
    ],
    () => [
      polished(
        rod(
          [
            [at.x + 0.14, TOP, at.z - 0.1],
            [at.x + 0.14, TOP + 0.2, at.z - 0.1],
            [right, TOP + 0.2, at.z - 0.1],
            [right, 0.3, at.z - 0.1],
          ],
          ...([0.035, COPPER] as const),
        ),
      ),
    ],
  ]
  return all.slice(0, parts).flatMap((make) => make())
}

/** The same of the second: the pot that it runs through, the tap, and the tube of glass. */
export const filteredWith = (area: Area, parts: number): BufferGeometry[] => {
  const at = middleOf(area)
  const { area: tube, bottom, height } = levelTubeOf(area)
  const pot = { x: at.x - 0.09, z: at.z + 0.04 }
  const up = TOP + LID
  const all: readonly (() => BufferGeometry[])[] = [
    () => [
      polished(post(pot, 0.14, 0.15, up, 0.22, STEEL)),
      polished(post(pot, 0.16, 0.16, up + 0.22, 0.03, STEEL)),
      polished(
        rod(
          [
            [pot.x, up + 0.24, pot.z],
            [pot.x, up + 0.33, pot.z],
            [at.x + 0.14, up + 0.33, at.z - 0.1],
            [at.x + 0.14, up + 0.14, at.z - 0.1],
          ],
          ...([0.03, COPPER] as const),
        ),
      ),
    ],
    () => [
      polished(
        rod(
          [
            [at.x + 0.18, STAND + 0.12, at.z + 0.25],
            [at.x + 0.2, STAND + 0.12, at.z + 0.4],
            [at.x + 0.2, STAND + 0.04, at.z + 0.41],
          ],
          ...([0.026, COPPER] as const),
        ),
      ),
    ],
    () => [
      block(
        { ...tube, z: tube.z - 0.025, depth: 0.03 },
        bottom,
        height,
        PALE,
        0,
      ),
      ...[bottom - 0.03, bottom + height].map((from) =>
        polished(
          block(
            {
              ...tube,
              x: tube.x - 0.02,
              z: tube.z - 0.03,
              width: 0.13,
              depth: 0.06,
            },
            ...([from, 0.03, STEEL, 0] as const),
          ),
        ),
      ),
    ],
  ]
  return all.slice(0, parts).flatMap((make) => make())
}

/** What is in the tube, one high. */
export const waterInTube = (area: Area) =>
  glazed(block(levelTubeOf(area).area, 0, 1, 0x4fa3d8, 0))
