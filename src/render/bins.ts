import type { BufferGeometry } from "three"
import { middleOf } from "./areas"
import { ORIGIN } from "./litter"
import { onRug } from "./rugs"
import {
  ball,
  block,
  BRASS,
  cover,
  glazed,
  join,
  polished,
  rod,
  spindle,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * Where rubbish goes, and the bags of it.
 */

/** The dark green of a bin bag, light enough to be seen at night. */
const BAG = 0x34503e
/** Lighter in the big bin, which is as green, for them to stand out from it. */
const BAG_IN_BIG_BIN = 0x86a184

/** A plump, shiny sack, tied at the top, this high and with a knot of this size. */
const sack = (area: Area, height: number, knot: number, color = BAG) => {
  const { x, z } = middleOf(area)
  const radius = (area.width / 2) * 0.96
  const squash = area.depth / area.width
  /** Its side from the floor up to the neck, as a part of its width. */
  const side: readonly Corner[] = [
    [0, 0],
    [0.7, 0],
    [0.92, 0.12],
    [1, 0.38],
    [0.94, 0.62],
    [0.66, 0.82],
    [0.24, 0.94],
    [0.1, 1],
  ]
  const body = glazed(
    spindle(
      ORIGIN,
      side.map(([out, up]) => [out * radius, up * height]),
      color,
      20,
    ),
  ).scale(1, 1, squash)
  // The knot, and its two ears
  const ear = (lean: number) =>
    ball(ORIGIN, 0, 0.035, color, 1.4)
      .rotateZ(lean)
      .translate(-0.05 * Math.sign(lean), 0.06, 0)
  const top = [ball(ORIGIN, 0.025, 0.04, color, 0.9), ear(0.5), ear(-0.5)].map(
    (shape) => glazed(shape.scale(knot, knot, knot).translate(0, height, 0)),
  )
  return join([body, ...top])
    .rotateY(0.2)
    .translate(x, 0, z)
}

/**
 * A bag of rubbish taken out of a bin, that fills its place and stands lower than
 * a bin.
 */
export const bagShape = (area: Area) => onRug(sack(area, 0.3, 1))

/** The big one, with all the bags of the big can in it. */
export const bigBagShape = (area: Area) => onRug(sack(area, 0.52, 1.4))

/*
 * A guest room's bin: a small tin can, open at the top, so that one sees how
 * full it is from above.
 */

/** How high the rim of a bin is, in tiles. */
export const BIN_RIM = 0.48
const BIN_FOOT = 0.17
/** How far its rim reaches out from its middle. */
export const BIN_TOP = 0.22
const BIN_FLOOR = 0.03
const PAPER = [0xf3ead6, 0xe4d6b4, 0xfaf6ec, 0xd6e0e8] as const

/** How far its inside reaches out at this height. */
const insideAt = (height: number) =>
  BIN_FOOT - 0.012 + ((BIN_TOP - BIN_FOOT) * height) / BIN_RIM

/** The can, empty: what is in it is drawn by `rubbishIn`. */
export const trashCan = (area: Area) => {
  const spot = middleOf(area)
  const tin = 0x3f5e4a
  return [
    glazed(
      spindle(
        spot,
        [
          [0, 0],
          [BIN_FOOT, 0],
          [BIN_FOOT + 0.004, 0.012],
          [BIN_TOP, BIN_RIM - 0.025],
          // Inside, down to its floor
          [BIN_TOP - 0.012, BIN_RIM - 0.025],
          [insideAt(BIN_FLOOR), BIN_FLOOR],
          [0, BIN_FLOOR],
        ],
        tin,
        24,
      ),
    ),
    // A brass band round the rim
    polished(
      spindle(
        spot,
        [
          [BIN_TOP - 0.012, BIN_RIM - 0.025],
          [BIN_TOP + 0.008, BIN_RIM - 0.025],
          [BIN_TOP + 0.008, BIN_RIM],
          [BIN_TOP - 0.012, BIN_RIM],
          [BIN_TOP - 0.012, BIN_RIM - 0.025],
        ],
        BRASS,
        24,
      ),
    ),
  ]
}

/**
 * What is in a bin with this much in it, out of all it holds: crumpled paper,
 * higher the more there is, and heaped over the rim once it is full.
 */
export const rubbishIn = (area: Area, count: number, holds: number) => {
  const spot = middleOf(area)
  const level = BIN_FLOOR + (BIN_RIM - BIN_FLOOR) * (count / holds) - 0.06
  const reach = insideAt(level)
  const crumpled = [0.6, 2.7, 4.6, 1.7, 3.6].slice(0, count + 1)
  return join([
    spindle(
      spot,
      // Only its top, as the can hides the rest
      [
        [reach, level],
        [reach * 0.6, level + 0.03],
        [0, level + 0.045],
      ],
      PAPER[1],
      18,
    ),
    ...crumpled.map((turn, index) => {
      const radius = 0.05 + 0.008 * (index % 2)
      const out = index === 0 ? 0 : reach - radius - 0.01
      const at = {
        x: spot.x + out * Math.cos(turn),
        z: spot.z + out * Math.sin(turn),
      }
      const middle = level + 0.03 + radius * (index === 0 ? 1 : 0.6)
      return ball(at, middle, radius, PAPER[index % PAPER.length], 0.8)
    }),
  ])
}

/*
 * The big can in the supply closet: a galvanised one with ribs round it, open at the
 * top, for one to see the bags in it.
 */

/** How high its rim is, in tiles. */
export const CAN_RIM = 0.8
/** How far its rim reaches out from its middle. */
export const CAN_TOP = 0.428
const CAN = { foot: 0.33, top: CAN_TOP - 0.018, floor: 0.06, wall: 0.014 }
const ZINC = 0xa9b4b8

/** How far its side reaches out at this height. */
const canAt = (height: number) =>
  CAN.foot + ((CAN.top - CAN.foot) * height) / CAN_RIM

export const bagCan = (area: Area) => {
  const spot = middleOf(area)
  const steel = (shape: BufferGeometry) => cover(shape, "plain", 0.7)
  const rib = (height: number) =>
    steel(
      spindle(
        spot,
        [
          [canAt(height - 0.02), height - 0.02],
          [canAt(height) + 0.016, height],
          [canAt(height + 0.02), height + 0.02],
        ],
        ZINC,
        28,
      ),
    )
  /** A handle on its side, this way round it. */
  const handle = (turn: number) => {
    const out = canAt(0.6)
    const across = 0.09
    return steel(
      rod(
        [
          [out - 0.01, 0.6, -across],
          [out + 0.03, 0.58, -across],
          [out + 0.03, 0.58, across],
          [out - 0.01, 0.6, across],
        ],
        ...([0.014, 0x7d888c, 8] as const),
      )
        .rotateY(turn)
        .translate(spot.x, 0, spot.z),
    )
  }
  return [
    steel(
      spindle(
        spot,
        [
          [0, 0],
          [CAN.foot, 0],
          [CAN.top, CAN_RIM - 0.02],
          // Its rolled rim
          [CAN_TOP, CAN_RIM - 0.02],
          [CAN_TOP, CAN_RIM],
          [CAN.top - CAN.wall, CAN_RIM],
          [CAN.foot - CAN.wall, CAN.floor],
          [0, CAN.floor],
        ],
        ZINC,
        28,
      ),
    ),
    ...[0.1, 0.3, 0.5].map(rib),
    // To the right and to the left, as the camera sees it
    ...[Math.PI / 4, (5 * Math.PI) / 4].map(handle),
  ]
}

/**
 * The bags in the big can with this many in it, out of all it holds: higher the more
 * there are, from where the camera sees the first of them, to a heap over the rim.
 */
export const bagsIn = (area: Area, count: number, holds: number) => {
  const spot = middleOf(area)
  const [low, high] = [CAN_RIM - 0.3, CAN_RIM - 0.04]
  const level = low + ((high - low) * (count - 1)) / (holds - 1)
  const reach = canAt(level) - CAN.wall - 0.005
  /** Each with its knot up, beside the others or on top of them. */
  const lying = (out: number, turn: number, bottom: number, size: number) => {
    const at = {
      x: spot.x + out * Math.cos(turn) - size / 2,
      z: spot.z + out * Math.sin(turn) - size / 2,
    }
    return sack(
      { ...at, width: size, depth: size },
      0.55 * size,
      0.8,
    ).translate(0, bottom, 0)
  }
  // The first at the back, where the near side of the can hides nothing
  const around = [3.9, 2.4, 5.4, 0.7].slice(0, Math.min(count, 4))
  return join([
    // The dark of the sacks below, down in the can
    spindle(
      spot,
      [
        [reach, level],
        [0, level + 0.02],
      ],
      0x26392d,
      20,
    ),
    ...around.map((turn, i) =>
      lying(reach - 0.2, turn, level - 0.03 + 0.012 * i, 0.38),
    ),
    ...(count > holds / 2 ? [lying(0.02, 1, level + 0.1, 0.42)] : []),
  ])
}

/*
 * The big bin in the street, where bags go: a steel one on wheels, dark green, with ribs
 * down its front and a bar to push it by. Its lid is folded back, for one to see how full
 * it is.
 */

/** How high its rim is, in tiles. */
export const BIG_BIN_RIM = 1.06
const WHEEL = 0.08
/** How thick its sides are, and how high the floor in it is. */
const SIDE = 0.05
const BIG_BIN_FLOOR = 0.24

/** The place of its body on the ground. */
const bodyOfBigBin = ({ x, z, width, depth }: Area): Area => ({
  ...{ x: x + 0.06, z: z + 0.08 },
  ...{ width: width - 0.12, depth: depth - 0.18 },
})

export const bigBin = (area: Area) => {
  const { x, z, width } = area
  const steel = { body: 0x2f5a46, lid: 0x24473a, dark: 0x1c1f1d }
  const body = bodyOfBigBin(area)
  const bottom = 2 * WHEEL - 0.02
  const right = body.x + body.width
  const front = body.z + body.depth
  /** One of its sides, over this place. */
  const side = (place: Area) =>
    cover(
      block(place, bottom, BIG_BIN_RIM - 0.04 - bottom, steel.body, 0.01),
      ...(["plain", 0.45] as const),
    )
  /** The edge round the top of it, a bit wider than the sides. */
  const edge = (place: Area) =>
    cover(
      block(place, BIG_BIN_RIM - 0.05, 0.05, steel.lid, 0.01),
      ...(["plain", 0.3] as const),
    )
  const ribs = [0.2, 0.4, 0.6, 0.8].map((share) =>
    block(
      {
        ...{ x: body.x + share * body.width - 0.03, z: front },
        ...{ width: 0.06, depth: 0.03 },
      },
      ...([bottom + 0.08, BIG_BIN_RIM - 0.3, steel.body, 0] as const),
    ),
  )
  const wheels = [0.12, body.width - 0.12].flatMap((along) =>
    [body.z + 0.12, front - 0.12].map((across) =>
      ball({ x: body.x + along, z: across }, WHEEL, WHEEL, steel.dark),
    ),
  )
  const bar = front + 0.03
  const inside = {
    ...{ x: body.x + SIDE, z: body.z + SIDE },
    ...{ width: body.width - 2 * SIDE, depth: body.depth - 2 * SIDE },
  }
  return [
    side({ ...body, width: SIDE }),
    side({ ...body, x: right - SIDE, width: SIDE }),
    side({ ...body, depth: SIDE }),
    side({ ...body, z: front - SIDE, depth: SIDE }),
    cover(
      block(inside, bottom, BIG_BIN_FLOOR - bottom, steel.dark, 0),
      ...(["plain", 0.1] as const),
    ),
    edge({ x, z: body.z - 0.02, width: SIDE + 0.08, depth: body.depth + 0.04 }),
    edge({
      ...{ x: x + width - SIDE - 0.08, z: body.z - 0.02 },
      ...{ width: SIDE + 0.08, depth: body.depth + 0.04 },
    }),
    edge({ x, z: body.z - 0.02, width, depth: SIDE + 0.03 }),
    edge({ x, z: front - SIDE - 0.01, width, depth: SIDE + 0.03 }),
    // The lid, hanging down behind it
    cover(
      block({ x, z, width, depth: 0.05 }, 0.2, BIG_BIN_RIM - 0.2, steel.lid),
      ...(["plain", 0.3] as const),
    ),
    ...ribs.map((rib) => cover(rib, "plain", 0.45)),
    ...wheels.map((each) => cover(each, "plain", 0.2)),
    cover(
      rod(
        [
          [body.x + 0.15, BIG_BIN_RIM - 0.16, front],
          [body.x + 0.15, BIG_BIN_RIM - 0.16, bar],
          [right - 0.15, BIG_BIN_RIM - 0.16, bar],
          [right - 0.15, BIG_BIN_RIM - 0.16, front],
        ],
        ...([0.02, 0x8d948f, 6] as const),
      ),
      ...(["plain", 1] as const),
    ),
  ]
}

/**
 * The bags in the big bin with this many in it, out of all it holds: higher the more
 * there are, to a heap over the rim.
 */
export const bagsInBigBin = (area: Area, count: number, holds: number) => {
  const body = bodyOfBigBin(area)
  const [low, high] = [BIG_BIN_RIM - 0.36, BIG_BIN_RIM - 0.1]
  const level = low + ((high - low) * (count - 1)) / (holds - 1)
  const size = 0.46
  /** Each this far along and across it, as a share of the way between its sides. */
  const lying = (along: number, across: number, bottom: number) =>
    sack(
      {
        x: body.x + SIDE + 0.01 + along * (body.width - 2 * SIDE - 0.02 - size),
        z:
          body.z + SIDE + 0.01 + across * (body.depth - 2 * SIDE - 0.02 - size),
        ...{ width: size, depth: size },
      },
      ...([0.5 * size, 0.8, BAG_IN_BIG_BIN] as const),
    ).translate(0, bottom, 0)
  // The first in the middle, then to both sides of it, and the last on top of the others
  const below = [
    ...([
      [0.5, 0.4],
      [0.16, 0.1],
      [0.84, 0.2],
      [0.1, 0.95],
    ] as const),
    ...([
      [0.9, 0.95],
      [0.5, 1],
    ] as const),
  ]
  const above = [
    ...([
      [0.3, 0.5],
      [0.7, 0.6],
      [0.5, 0.2],
      [0.55, 0.7],
    ] as const),
  ]
  const first = below.slice(0, count)
  const others = above.slice(0, Math.max(0, count - below.length))
  return join([
    // What lies under them, down in the bin
    block(
      {
        ...{ x: body.x + SIDE, z: body.z + SIDE },
        ...{ width: body.width - 2 * SIDE, depth: body.depth - 2 * SIDE },
      },
      ...([level - 0.05, 0.06, 0x26392d, 0] as const),
    ),
    ...first.map(([along, across]) => lying(along, across, level)),
    ...others.map(([along, across], i) =>
      lying(along, across, level + 0.13 + 0.02 * i),
    ),
  ])
}
