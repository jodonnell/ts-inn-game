import type { BufferGeometry } from "three"
import { CLOTH } from "./litter"
import {
  block,
  glazed,
  spindle,
  varnished,
  WALNUT,
  type Area,
  type Corner,
} from "./shapes"

/*
 * The supply closet's open shelves, and what is stocked on them. Each set of
 * shelves stands against the wall at the north of its area.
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
 * Towels on the lowest shelf, sheets folded flat on the next, pillows on the
 * one over that, and blankets on the top.
 */
export const linens = (area: Area): BufferGeometry[] => {
  const z = area.z + 0.08
  const { white, cream, blue, sage, rose, pale } = LINEN
  const towels = [
    [white, white, white, blue],
    [cream, cream, sage, sage],
    [white, rose, rose, white],
    [blue, blue, white, white],
  ]
  const sheets = [
    [white, white, pale, pale, white],
    [cream, white, white, cream, white],
    [pale, white, white, white, pale],
  ]
  const blankets = [
    [sage, cream],
    [rose, blue],
  ]
  const along = (count: number) => placesAlong(area, count)
  return [
    ...frame(area),
    ...along(towels.length).flatMap((place, i) =>
      pile(place, z, SHELVES[0], towels[i], 0.085),
    ),
    ...along(sheets.length).flatMap((place, i) =>
      pile(place, z, SHELVES[1], sheets[i], 0.055),
    ),
    // Plump, two to a place
    ...along(3).flatMap((place) =>
      pile(place, z, SHELVES[2], [white, white], 0.14, {
        ...{ depth: 0.3, edge: 0.05 },
      }),
    ),
    ...along(blankets.length).flatMap((place, i) =>
      pile(place, z, SHELVES[3], blankets[i], 0.11),
    ),
  ]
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

/**
 * A pack of toilet rolls, three by two and two high, in clear wrap: the ends of
 * its front ones show as rings.
 */
const pack = ({ x, width }: { x: number; width: number }, z: number) => {
  const [deep, high] = [0.24, 0.24]
  const wrap = { x: x - width / 2, z, width, depth: deep }
  return [
    glazed(block(wrap, SHELVES[0], high, CLOTH.white, 0)),
    ...[0, 1].flatMap((up) =>
      [-1, 0, 1].map((across) =>
        block(
          {
            ...{ x: x + (across * width) / 3 - 0.02, z: z + deep },
            ...{ width: 0.04, depth: 0.004 },
          },
          SHELVES[0] + 0.04 + up * 0.12,
          0.04,
          CARDBOARD,
          0,
        ),
      ),
    ),
  ]
}

/**
 * Packs of toilet rolls on the lowest shelf, shampoo on the next, lotion on the
 * one over that, and bars of soap on the top.
 */
export const toiletries = (area: Area): BufferGeometry[] => {
  const [back, front] = [area.z + 0.14, area.z + 0.34]
  const rows = (count: number, z: number) =>
    placesAlong(area, count).map(({ x }, i) => ({ x, z, i }))
  const SHAMPOO = [0x2f7f8f, 0xe0b04c, 0x8a5fa0, 0xd97a5c, 0x3f8f5a] as const
  const LOTION = [0x8fbf9a, 0xf0d8a8, 0xa9c8e0] as const
  const SOAP = [0xf3e9d2, 0xe8c4c4, 0xc9dcb8, 0xd8d0e8] as const
  const CAP = 0xf2efe6
  return [
    ...frame(area),
    ...placesAlong(area, 4).flatMap((place) => pack(place, area.z + 0.1)),
    ...rows(8, front).flatMap(({ x, z, i }) =>
      bottle(x, z, SHELVES[1], [0.3, 0.17], [SHAMPOO[i % 5], CAP]),
    ),
    // For the guest rooms' bathrooms
    ...rows(9, front).flatMap(({ x, z, i }) =>
      bottle(x, z, SHELVES[2], [0.3, 0.13], [LOTION[i % 3], CAP]),
    ),
    // In stacks of three
    ...rows(SOAP.length, back + 0.05).flatMap(({ x, z, i }) =>
      [0, 1, 2].map((up) =>
        block(
          { x: x - 0.07, z: z - 0.04, width: 0.14, depth: 0.09 },
          SHELVES[3] + up * 0.045,
          0.04,
          SOAP[(i + up) % SOAP.length],
          0,
        ),
      ),
    ),
  ]
}
