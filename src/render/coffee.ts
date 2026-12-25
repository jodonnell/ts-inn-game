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
} from "./shapes"
import { NO_COFFEE, noCoffeeSign, PICTURE_HEIGHT } from "./signs"

/*
 * The lobby's coffee machine, on a low cupboard with its back to the north. One
 * sees from afar how much coffee there is: by the beans on top, and by the pot.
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

/** How high the sign of an empty one is. */
const SIGN = 0.54

/** It stands before the machine, as over it one would hide what is behind. */
const emptySign = (x: number, z: number) =>
  noCoffeeSign({ x: 0, top: 0, z: 0, width: 1, rim: NO_COFFEE }).map(
    (shape) => {
      const size = SIGN / PICTURE_HEIGHT
      return shape.scale(size, size, size).translate(x, TOP + SIGN, z)
    },
  )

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
    ...(share > 0 ? [] : emptySign(middle, z + depth + 0.01)),
    cup(area.x + 0.22, z + 0.2),
    cup(area.x + 0.33, z + 0.34),
    cup(area.x + 0.2, z + 0.44),
  ]
}
