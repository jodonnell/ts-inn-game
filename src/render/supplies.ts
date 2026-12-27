import type { BufferGeometry } from "three"
import { CLOTH } from "./linen"
import {
  block,
  BRASS,
  glazed,
  join,
  polished,
  spindle,
  turnedSouth,
  varnished,
  WALNUT,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * The supply closet's open shelves, against the wall at the north of their area, and
 * the toiletries on the wall, with what is stocked on them.
 */

/** How high each shelf is, from the floor up: what is on it stands there. */
const SHELVES = [0.06, 0.48, 0.9, 1.32] as const
const DEEP = 0.46
const BOARD = 0.03
const CARDBOARD = 0xb89870
/** The boards of the chest, as it stands where hardly any light falls */
const [PINE, PINE_LID] = [0xb87a45, 0xcf935a]

/** The frame: two sides, a back, and the shelves between them, up to the top one. */
const frame = (
  area: Area,
  shelves: readonly number[] = SHELVES,
  top = 1.62,
) => {
  const { body, front, dark } = WALNUT
  const z = area.z + 0.03
  const [left, right] = [area.x + 0.04, area.x + area.width - 0.04]
  const across = { x: left, z, width: right - left, depth: DEEP }
  return [
    varnished(block({ ...across, depth: 0.02 }, 0, top, dark, 0)),
    ...[left, right - 0.05].map((x) =>
      varnished(block({ x, z, width: 0.05, depth: DEEP }, 0, top, body), true),
    ),
    ...[...shelves, top].map((y) =>
      varnished(block(across, y - BOARD, BOARD, front, 0)),
    ),
  ]
}

/** The middle of each of so many places along a shelf, from its left. */
const placesAlong = (area: Area, count: number) => {
  const [from, to] = [area.x + 0.12, area.x + area.width - 0.12]
  const step = (to - from) / count
  return Array.from({ length: count }, (_, i) => ({
    x: from + step * (i + 0.5),
    width: 0.85 * step,
  }))
}

/**
 * The shelves for sheets, and those for towels beside them. Nothing else is on them, as all
 * that lies there looks as if it could be taken. What they hold is shown one by one, as much
 * as there is: see `stockOf`.
 */
export const linens = (area: Area): BufferGeometry[] => frame(area)
export const towelShelves = (area: Area): BufferGeometry[] => frame(area)

/** The boards of the larder, from the floor up. One sees over it, as it is in the middle. */
const LARDER = [0.06, 0.46, 0.86] as const
export const larder = (area: Area): BufferGeometry[] =>
  frame(area, LARDER.slice(0, 2), LARDER[2])
/** So many crates stand side by side on a board of it, in each half. */
const ABREAST = 3

/** Where crates stand in the left or the right half of the larder, those seen best first. */
export const placesInLarder = (
  area: Area,
  half: 0 | 1,
): readonly Readonly<{ area: Area; bottom: number }>[] => {
  const width = area.width / 2
  const own = { ...area, x: area.x + half * width, width }
  return LARDER.toReversed().flatMap((bottom) =>
    placesAlong(own, ABREAST).map(({ x, width }) => ({
      area: { x: x - width / 2, z: area.z + 0.07, width, depth: 0.36 },
      bottom,
    })),
  )
}

/**
 * A chest of light boards with brass round it, low enough for one to look down into. It is shut: what
 * is in it shows in a window.
 */
export const storeChest = (area: Area): BufferGeometry[] => {
  const { body: dark } = WALNUT
  const inner = {
    ...{ x: area.x + 0.05, z: area.z + 0.05 },
    ...{ width: area.width - 0.1, depth: area.depth - 0.1 },
  }
  const { x, z, width, depth } = inner
  const [high, lid] = [0.5, 0.13]
  const around = (by: number): Area => ({
    ...{ x: x - by, z: z - by },
    ...{ width: width + 2 * by, depth: depth + 2 * by },
  })
  const band = (part: Area, bottom: number, height: number) =>
    polished(block(part, bottom, height, BRASS, 0.008))
  const middle = x + width / 2
  return [
    varnished(block(inner, 0.04, high - 0.04, PINE, 0.01)),
    varnished(block(around(0.015), 0, 0.09, dark, 0.01)),
    // Gaps between its boards
    ...[0.2, 0.35].map((y) =>
      varnished(block(around(0.002), y, 0.012, dark, 0)),
    ),
    varnished(block(around(0.02), high, lid, PINE_LID, 0.04)),
    ...[0.18, 0.82].map((along) =>
      band(
        { ...around(0.03), x: x + along * width - 0.035, width: 0.07 },
        ...([0.02, high + lid - 0.01] as const),
      ),
    ),
    // The hasp, on the side of the camera
    band(
      { x: middle - 0.06, z: z + depth, width: 0.12, depth: 0.045 },
      ...([high - 0.12, 0.2] as const),
    ),
  ]
}

/** The shelves that stock lies on, best seen first. */
const STOCKED = [SHELVES[2], SHELVES[1], SHELVES[0]] as const
/** How thick the sheets of a bed are once folded, or a towel. */
const FOLDED = 0.11

/** One towel, or the sheets of one bed, folded: towels are white with a stripe. */
const folded = (
  kind: "linens" | "towels",
  { x, width }: { x: number; width: number },
  z: number,
  bottom: number,
): BufferGeometry => {
  const cloth = { x: x - width / 2, z, width, depth: 0.34 }
  if (kind === "linens")
    return block(cloth, bottom, FOLDED - 0.004, CLOTH.pale, 0.02)
  const stripe = { ...cloth, x: x + 0.24 * width, width: 0.07 }
  return join([
    block(cloth, bottom, FOLDED - 0.008, CLOTH.white, 0.02),
    // Around it, so a little further out to the front and on top
    block(
      { ...stripe, depth: cloth.depth + 0.004 },
      ...([bottom, FOLDED - 0.004, CLOTH.blue, 0.02] as const),
    ),
  ])
}

/**
 * The sheets of beds, or the towels, that lie on their shelves, in the order in which
 * they are put there: on every shelf side by side, then on top of those. Each looks like
 * one, as whoever sees a pile of three would expect to take three.
 */
export const stockOf = (
  kind: "linens" | "towels",
  area: Area,
): BufferGeometry[] =>
  [...STOCKED, ...STOCKED.map((shelf) => shelf + FOLDED)].flatMap((bottom) =>
    placesAlong(area, 2).map((place) =>
      folded(kind, place, area.z + 0.08, bottom),
    ),
  )

/** A bottle, round, this high and wide, with a cap. */
const bottle = (
  x: number,
  z: number,
  bottom: number,
  [high, wide]: readonly [number, number],
  [color, cap]: readonly [number, number],
) => {
  const r = wide / 2
  // No bottom, as it stands on a shelf
  const body: Corner[] = [
    [r, 0],
    [r, 0.75 * high],
    [0.45 * r, 0.88 * high],
    [0, 0.88 * high],
  ]
  const top: Corner[] = [
    [0.4 * r, 0.86 * high],
    [0.4 * r, high],
    [0, high],
  ]
  return [
    glazed(spindle({ x, z }, body, color, 7)).translate(0, bottom, 0),
    spindle({ x, z }, top, cap, 6).translate(0, bottom, 0),
  ]
}

/** A toilet roll lying on its side, with its end to the front. */
const roll = (x: number, bottom: number) =>
  [
    { out: 0.065, long: 0.13, color: CLOTH.white },
    { out: 0.022, long: 0.134, color: CARDBOARD },
  ].map(({ out, long, color }) =>
    turnedSouth(
      [x, bottom + 0.065, 0.02],
      [
        [out, 0],
        [out, long],
        [0, long],
      ],
      color,
      10,
    ),
  )

/** How high the two boards on the wall are that toiletries stand on. */
const ON_WALL = [1.04, 1.44] as const

/**
 * On the wall over the washer and the dryer: shampoo and toilet rolls on the lower
 * shelf, lotion and bars of soap on the upper. As if on a wall that faces south,
 * around the middle of it.
 */
export const toiletries = (width: number): BufferGeometry[] => {
  const [low, high] = ON_WALL
  const [left, z] = [-width / 2, 0.1]
  const SHAMPOO = [0x2f7f8f, 0xe0b04c, 0x8a5fa0, 0xd97a5c, 0x3f8f5a] as const
  const LOTION = [0x8fbf9a, 0xf0d8a8, 0xa9c8e0] as const
  const SOAP = [0xf3e9d2, 0xe8c4c4, 0xc9dcb8, 0xd8d0e8] as const
  const CAP = 0xf2efe6
  const row = (count: number, from: number, apart: number) =>
    Array.from({ length: count }, (_, i) => ({ x: left + from + i * apart, i }))
  return [
    ...ON_WALL.map((y) =>
      varnished(
        block(
          { x: left, z: 0, width, depth: 0.19 },
          ...([y - BOARD, BOARD, WALNUT.front, 0] as const),
        ),
      ),
    ),
    ...row(4, 0.12, 0.16).flatMap(({ x, i }) =>
      bottle(x, z, low, [0.27, 0.14], [SHAMPOO[i % 5], CAP]),
    ),
    ...row(5, 0.82, 0.14).flatMap(({ x }) => roll(x, low)),
    // One on two others
    ...row(4, 0.89, 0.14).flatMap(({ x }) => roll(x, low + 0.12)),
    // For the guest rooms' bathrooms
    ...row(5, 0.1, 0.14).flatMap(({ x, i }) =>
      bottle(x, z, high, [0.26, 0.11], [LOTION[i % 3], CAP]),
    ),
    // In stacks of three
    ...row(SOAP.length, 0.86, 0.17).flatMap(({ x, i }) =>
      [0, 1, 2].map((up) =>
        block(
          { x: x - 0.07, z: z - 0.045, width: 0.14, depth: 0.09 },
          high + up * 0.045,
          0.04,
          SOAP[(i + up) % SOAP.length],
          0,
        ),
      ),
    ),
  ]
}
