import type { BufferGeometry } from "three"
import {
  block,
  BRASS,
  glazed,
  IRON,
  join,
  polished,
  spindle,
  varnished,
  WALNUT,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"
import { NO_COFFEE, noCoffeeSign } from "./signs"

/*
 * The lobby's coffee machine, on a low cupboard with its back to the north. One
 * sees from afar how much coffee there is: by a board before it with a cup for
 * each that is left, or a sign in its place once there is none. The beans on top and
 * the pot show it too.
 */

export const COFFEE = 0x3a2114
const ENAMEL = { body: 0xb5443a, trim: 0xefe3c4 }
const GLASS = 0xcfe0e4
const CHINA = 0xf6f2e8

/**
 * How high the cupboard is, and the parts of the machine on it. They are low, so
 * that a key in the hand of someone behind them is in sight.
 */
const TOP = 0.52
const HEAD = { bottom: TOP + 0.28, top: TOP + 0.4 }

/** How high the coffee in the pot stands if it is full, and the beans on top. */
const FULL = 0.1

/** Something turned that is glass, with as large a share of its coffee in it. */
const vessel = (
  spot: Readonly<{ x: number; z: number }>,
  bottom: number,
  profile: readonly Corner[],
  share: number,
) => {
  const at = (part: readonly Corner[], color: number) =>
    glazed(
      spindle(
        spot,
        part.map(([out, up]) => [out, bottom + up]),
        color,
        14,
      ),
    )
  if (share <= 0) return [at(profile, GLASS)]
  const level = FULL * share
  const next = profile.findIndex(([, up]) => up >= level)
  const [[fromOut, fromUp], [toOut, toUp]] = [profile[next - 1], profile[next]]
  const part = (level - fromUp) / (toUp - fromUp)
  const edge: Corner = [fromOut + part * (toOut - fromOut), level]
  return [
    at([...profile.slice(0, next), edge], COFFEE),
    at([edge, ...profile.slice(toUp > level ? next : next + 1)], GLASS),
  ]
}

const cupboard = ({ x: left, z: north, width, depth }: Area) => {
  const { body, front, dark } = WALNUT
  const [x, z] = [left + 0.08, north + 0.03]
  const [wide, deep] = [width - 0.16, 0.8 * depth]
  const door = 0.5 * wide - 0.07
  return [
    varnished(
      block(
        { x: x + 0.04, z, width: wide - 0.08, depth: deep - 0.05 },
        0,
        0.07,
        dark,
        0,
      ),
    ),
    varnished(
      block({ x, z, width: wide, depth: deep }, 0.06, TOP - 0.1, body, 0.02),
      true,
    ),
    varnished(
      block(
        { x: x - 0.03, z, width: wide + 0.06, depth: deep + 0.04 },
        ...([TOP - 0.05, 0.05, front, 0.02] as const),
      ),
    ),
    ...[x + 0.05, x + wide / 2 + 0.02].flatMap((from, i) => [
      varnished(
        block(
          { x: from, z: z + deep - 0.01, width: door, depth: 0.03 },
          ...([0.12, TOP - 0.24, front, 0.012] as const),
        ),
        true,
      ),
      polished(
        block(
          {
            ...{ x: i === 0 ? from + door - 0.05 : from + 0.02 },
            ...{ z: z + deep + 0.015, width: 0.03, depth: 0.02 },
          },
          ...([0.32, 0.03, BRASS, 0] as const),
        ),
      ),
    ]),
  ]
}

/** One of its cups for a hand to hold, full, from the middle of its underside. */
export const cupInHand = (isEmpty = false): BufferGeometry =>
  join([
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0, 0],
          [0.036, 0],
          [0.06, 0.09],
          [0.05, 0.09],
          [0.046, 0.075],
        ],
        ...([CHINA, 14] as const),
      ),
    ),
    glazed(
      spindle(
        { x: 0, z: 0 },
        [
          [0.047, 0.075],
          [0, 0.075],
        ],
        ...([isEmpty ? CHINA : COFFEE, 14] as const),
      ),
    ),
  ])

const cup = (x: number, z: number) =>
  glazed(
    spindle(
      { x, z },
      [
        [0.03, TOP],
        [0.05, TOP + 0.08],
        [0.04, TOP + 0.08],
        [0, TOP + 0.03],
      ],
      ...([CHINA, 12] as const),
    ),
  )

/** How far the front of the cupboard is from the back of its place. */
const FRONT = 0.86

/** As high as the machine, for the low wall before it to hide little of it. */
const SIGN_TOP = 1.06

/** It stands before the cupboard and is as wide, as over it one would hide what is behind. */
const emptySign = ({ x, z, width }: Area) =>
  noCoffeeSign({
    ...{ x: x + width / 2, top: SIGN_TOP, z: z + FRONT },
    ...{ width: 0.98 * width, rim: NO_COFFEE },
  })

/** The cups on the board: dark for one that is left, and pale for one that is gone. */
export const CUPS = { left: 0x5a2c17, gone: 0xdccdb0 }
/** It stands on the edge of the cupboard, as the low wall hides what is lower. */
const BOARD = { bottom: TOP - 0.01, height: 0.5, rim: 0.03, enamel: 0xf8ecd2 }
/** In how many rows the cups on it are, and how wide each is at most. */
const ROWS = 2
const WIDEST = 0.42

/**
 * The board before the machine, with as many cups as the machine holds. Those
 * that are left are the first of them, row by row from the top.
 */
export const cupsBoard = (
  { x, z, width }: Area,
  left: number,
  holds: number,
): BufferGeometry[] => {
  const { bottom, height, rim, enamel } = BOARD
  const front = z + FRONT
  const plate = (edge: number, depth: number, color: number) =>
    block(
      { x: x + 0.01 + edge, z: front, width: width - 0.02 - 2 * edge, depth },
      ...([bottom + edge, height - 2 * edge, color, 0] as const),
    )
  const inRow = Math.ceil(holds / ROWS)
  const apart = (width - 0.02 - 2 * rim) / inRow
  const wide = Math.min(apart, WIDEST)
  const tall = (height - 2 * rim) / ROWS
  const cupAt = (i: number) => {
    const color = i < left ? CUPS.left : CUPS.gone
    const fromLeft = x + 0.01 + rim + (i % inRow) * apart + (apart - wide) / 2
    const up =
      bottom + rim + (ROWS - 1 - Math.floor(i / inRow)) * tall + 0.16 * tall
    const part = (from: number, to: number, low: number, high: number) =>
      block(
        {
          ...{ x: fromLeft + from * wide, width: (to - from) * wide },
          ...{ z: front + 0.04, depth: 0.012 },
        },
        ...([up + low * tall, (high - low) * tall, color, 0] as const),
      )
    // The cup, and its handle to the right
    return [
      part(0.12, 0.7, 0, 0.68),
      part(0.7, 0.9, 0.46, 0.56),
      part(0.7, 0.9, 0.14, 0.24),
      part(0.81, 0.9, 0.24, 0.46),
    ]
  }
  return [
    plate(0, 0.03, BRASS),
    plate(rim, 0.04, enamel),
    ...Array.from({ length: holds }, (_, i) => cupAt(i)).flat(),
  ]
}

/**
 * The machine with such a share of its coffee left, from 0 to 1. With none, a sign before
 * it says so.
 */
export const coffeeMachine = (area: Area, share: number): BufferGeometry[] => {
  const x = area.x + 0.46
  const z = area.z + 0.1
  const [width, depth] = [0.42, 0.5]
  const middle = x + width / 2
  const pot = { x: middle, z: z + 0.33 }
  const enamel = (from: Area, bottom: number, top: number, color: number) =>
    glazed(block(from, bottom, top - bottom, color, 0.025))
  return [
    ...cupboard(area),
    enamel({ x, z, width, depth }, TOP, TOP + 0.05, ENAMEL.body),
    enamel({ x, z, width, depth: 0.16 }, TOP, HEAD.top, ENAMEL.body),
    enamel({ x, z, width, depth }, HEAD.bottom, HEAD.top, ENAMEL.body),
    enamel(
      { x: x + 0.05, z: z + depth - 0.01, width: width - 0.1, depth: 0.02 },
      ...([HEAD.bottom + 0.04, HEAD.top - 0.04, ENAMEL.trim] as const),
    ),
    // The hot plate, and the pot on it
    spindle(
      pot,
      [
        [0.13, TOP + 0.05],
        [0.13, TOP + 0.062],
        [0, TOP + 0.062],
      ],
      ...([IRON, 14] as const),
    ),
    ...vessel(
      pot,
      TOP + 0.062,
      [
        [0.1, 0],
        [0.13, 0.05],
        [0.125, 0.1],
        [0.08, 0.16],
        [0.085, 0.18],
        [0, 0.18],
      ],
      share,
    ),
    // Its handle, to the right
    block(
      { x: pot.x + 0.125, z: pot.z - 0.015, width: 0.045, depth: 0.03 },
      ...([TOP + 0.1, 0.11, IRON, 0.012] as const),
    ),
    // The beans, on top
    ...vessel(
      { x: middle, z: z + 0.22 },
      HEAD.top,
      [
        [0.08, 0],
        [0.13, 0.05],
        [0.135, 0.1],
        [0.135, 0.12],
      ],
      share,
    ),
    spindle(
      { x: middle, z: z + 0.22 },
      [
        [0.145, HEAD.top + 0.12],
        [0.145, HEAD.top + 0.135],
        [0, HEAD.top + 0.145],
      ],
      ...([IRON, 14] as const),
    ),
    ...(share > 0 ? [] : emptySign(area)),
    cup(area.x + 0.22, z + 0.2),
    cup(area.x + 0.33, z + 0.34),
    cup(area.x + 0.2, z + 0.44),
  ]
}
