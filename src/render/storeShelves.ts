import type { BufferGeometry } from "three"
import {
  block,
  BRASS,
  polished,
  varnished,
  WALNUT,
  type Area,
} from "@/src/shared/render/shapes"

/*
 * The rack against the left wall of the storeroom, of which only the frame is left at first. The
 * boards that are put into it are drawn by themselves, as they are built one after another, and
 * so is what lies on them: see src/game/render/storeShelves.ts.
 */

/** How high the top of each board is, from the lowest up: two for each of the shelves. */
export const BOARDS_AT = [0.32, 0.72, 1.12, 1.52] as const
/** How high the posts are. */
const HIGH = 1.7
const [POST, THICK] = [0.06, 0.035]
const PINE = 0xc58a50

/** What a board covers, and what may stand on it: between the posts, which are at its corners. */
const boardArea = ({ x, z, width, depth }: Area): Area => ({
  ...{ x: x + 0.05, z: z + POST },
  ...{ width: width - 0.08, depth: depth - 2 * POST },
})

/** The old frame: posts at the corners, what holds them together, and a slat to keep it upright. */
export const shelves = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const { body, dark } = WALNUT
  const [near, far] = [x + 0.03, x + width - POST]
  const [north, south] = [z + 0.02, z + depth - POST - 0.02]
  const middle = z + depth / 2 - POST / 2
  const post = (left: number, back: number) =>
    varnished(
      block({ x: left, z: back, width: POST, depth: POST }, 0, HIGH, body, 0),
      true,
    )
  return [
    ...[near, far].flatMap((left) =>
      [north, south].map((back) => post(left, back)),
    ),
    post(near, middle),
    // Rungs at both ends, on which the boards lie
    ...[north, south].flatMap((back) =>
      [...BOARDS_AT, HIGH].map((top) =>
        varnished(
          block(
            { x: near, z: back + 0.01, width: far - near, depth: 0.04 },
            ...([top - THICK - 0.05, 0.045, dark, 0] as const),
          ),
        ),
      ),
    ),
    // Along the wall, at the top and at the foot
    ...[0.08, HIGH - 0.06].map((bottom) =>
      varnished(
        block(
          { x: near, z: north, width: 0.03, depth: south - north },
          ...([bottom, 0.06, dark, 0] as const),
        ),
      ),
    ),
  ]
}

/** One of the boards, from its number, this share of it from the back of the room. */
export const boardOf = (area: Area, i: number, share = 1): BufferGeometry[] => {
  const all = boardArea(area)
  const half = all.width / 2
  // Two planks beside each other, and brackets below the upper ones
  const planks = [0, 1].map((k) =>
    varnished(
      block(
        {
          ...{ x: all.x + k * half, z: area.z + 0.01 },
          ...{ width: half - 0.008, depth: share * (area.depth - 0.02) },
        },
        ...([BOARDS_AT[i] - THICK, THICK, PINE, 0.004] as const),
      ),
    ),
  )
  const hasBrackets = i >= BOARDS_AT.length / 2 && share === 1
  const brackets = hasBrackets
    ? [0.25, 0.75].map((along) =>
        polished(
          block(
            {
              ...{ x: all.x, z: area.z + along * area.depth - 0.02 },
              ...{ width: all.width, depth: 0.04 },
            },
            ...([BOARDS_AT[i] - THICK - 0.022, 0.022, BRASS, 0] as const),
          ),
        ),
      )
    : []
  return [...planks, ...brackets]
}

/** How many things stand side by side on a board. */
export const ABREAST = 4

/** What each of those covers, from the back of the room to its front. */
export const placesOnBoard = (area: Area): readonly Area[] => {
  const { x, z, width, depth } = boardArea(area)
  const step = depth / ABREAST
  return Array.from({ length: ABREAST }, (_, i) => ({
    ...{ x: x + 0.03, z: z + (i + 0.08) * step },
    ...{ width: width - 0.06, depth: 0.84 * step },
  }))
}
