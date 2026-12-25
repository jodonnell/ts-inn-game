import type { BufferGeometry } from "three"
import { CLOTH } from "./linen"
import {
  block,
  glazed,
  join,
  spindle,
  turnedSouth,
  varnished,
  WALNUT,
  type Area,
  type Corner,
} from "./shapes"

/*
 * The supply closet's open shelves, against the wall at the north of their area, and
 * the toiletries on the wall, with what is stocked on them.
 */

/** How high each shelf is, from the floor up: what is on it stands there. */
const SHELVES = [0.06, 0.48, 0.9, 1.32] as const
const TOP = 1.62
const DEEP = 0.46
const BOARD = 0.03
const CARDBOARD = 0xb89870

const LINEN = {
  ...{ white: CLOTH.white, cream: 0xefe3c4, blue: CLOTH.blue },
  ...{ sage: 0x9db08a, rose: 0xd9a3a0, pale: 0xcfdfe8 },
}

/** The frame: two sides, a back, and the shelves between them. */
const frame = (area: Area) => {
  const { body, front, dark } = WALNUT
  const z = area.z + 0.03
  const [left, right] = [area.x + 0.04, area.x + area.width - 0.04]
  const across = { x: left, z, width: right - left, depth: DEEP }
  return [
    varnished(block({ ...across, depth: 0.02 }, 0, TOP, dark, 0)),
    ...[left, right - 0.05].map((x) =>
      varnished(block({ x, z, width: 0.05, depth: DEEP }, 0, TOP, body), true),
    ),
    ...[...SHELVES, TOP].map((y) =>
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

/** Folded cloth, one on another, with soft edges. */
const pile = (
  { x, width }: { x: number; width: number },
  z: number,
  bottom: number,
  folds: readonly number[],
  thick: number,
  { depth = 0.34, edge = 0 } = {},
) =>
  folds.map((color, i) =>
    block(
      { x: x - width / 2, z, width, depth },
      bottom + i * thick,
      thick - 0.004,
      color,
      edge,
    ),
  )

/**
 * The shelves for sheets, with pillows and blankets over them. The sheets are shown one
 * by one, as many as there are: see `stockOf`.
 */
export const linens = (area: Area): BufferGeometry[] => {
  const z = area.z + 0.08
  const { white, cream, blue, sage, rose } = LINEN
  const along = (count: number) => placesAlong(area, count)
  return [
    ...frame(area),
    // Plump, two to a place
    ...along(2).flatMap((place) =>
      pile(place, z, SHELVES[2], [white, white], 0.14, {
        ...{ depth: 0.3, edge: 0.05 },
      }),
    ),
    ...along(2).flatMap((place, i) =>
      pile(place, z, SHELVES[3], i ? [rose, blue] : [sage, cream], 0.11),
    ),
  ]
}

/** The shelves for towels, beside them, with nothing else. */
export const towelShelves = (area: Area): BufferGeometry[] => frame(area)

/** What is shown one by one on the shelves: how it is folded, and where, best seen first. */
const STOCK = {
  linens: {
    shelves: [SHELVES[1], SHELVES[0]],
    // With spare ones from the shop, there are more than fit on those.
    overThem: [TOP],
    folds: [LINEN.pale, LINEN.white, LINEN.cream],
    thick: 0.055,
  },
  towels: {
    shelves: [SHELVES[2], SHELVES[1], SHELVES[0]],
    overThem: [],
    folds: [LINEN.white, LINEN.blue, LINEN.white],
    thick: 0.05,
  },
} as const

/**
 * The sheets of beds, or the towels, that lie on their shelves, in the order in which
 * they are put there: on every shelf side by side, then on top of those, and last over
 * all shelves.
 */
export const stockOf = (
  kind: keyof typeof STOCK,
  area: Area,
): BufferGeometry[] => {
  const { shelves, overThem, folds, thick } = STOCK[kind]
  const high = folds.length * thick
  const bottoms = [
    ...shelves,
    ...shelves.map((shelf) => shelf + high),
    ...overThem,
  ]
  return bottoms.flatMap((bottom) =>
    placesAlong(area, 2).map((place) =>
      join(
        pile(
          ...([place, area.z + 0.08, bottom] as const),
          ...([folds, thick, { edge: 0.015 }] as const),
        ),
      ),
    ),
  )
}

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
