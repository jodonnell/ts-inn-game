import type { BufferGeometry } from "three"
import type { Litter } from "@/src/sim/world"
import { middleOf } from "./areas"
import { LEFTOVERS } from "./leftovers"
import { RUG_HEIGHT } from "./rugs"
import {
  ball,
  BRASS,
  block,
  cover,
  glazed,
  join,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  type Area,
  type Corner,
} from "./shapes"

/*
 * What guests have left on the floor, for someone to pick up. Each thing is larger
 * than life, and lies askew, so that it looks neither like a part of the room nor
 * like something put there.
 */

export const CLOTH = { white: 0xfdf9f0, blue: 0x4c86a3, pale: 0xb9d0de }
const GLASS = 0x4cc274
const CHINA = 0xfdfaf2
/** How much larger than the rest the small things are, to be seen at night. */
const ENLARGED = 4 / 3
const ORIGIN = { x: 0, z: 0 }

/** Rounder than a box and squarer than a ball. */
const plump = (value: number) => Math.sign(value) * Math.abs(value) ** 0.55

/** One from a bed, with the dent of a head in it. */
const pillow = () => {
  const [width, depth, height] = [0.6, 0.38, 0.2]
  return [
    surface(
      28,
      10,
      (u, v) => {
        const [way, rise] = [-u * 2 * Math.PI, (v - 0.5) * Math.PI]
        const out = Math.max(0, Math.cos(rise)) ** 0.6
        const dent = v > 0.5 ? 0.05 * (1 - out) : 0
        return [
          (width / 2) * plump(Math.cos(way)) * out,
          (height / 2) * (1 + Math.sin(rise)) - dent,
          (depth / 2) * plump(Math.sin(way)) * out,
        ]
      },
      CLOTH.white,
    ).rotateY(0.3),
  ]
}

/** A towel as it was dropped: in folds, pulled together, with striped ends. */
const towel = (
  [width, depth, height]: readonly [number, number, number],
  seed: number,
  [color, stripe]: readonly [number, number],
) =>
  surface(
    36,
    16,
    (u, v) => {
      const [along, across] = [2 * u - 1, 2 * v - 1]
      // Its ends fan out, and its sides go in and out.
      const pinch = 0.66 + 0.3 * along ** 2 + 0.04 * Math.sin(9 * along + seed)
      const bend = 0.12 * Math.sin(2.6 * along + seed)
      const edge = (1 - across ** 6) * (1 - along ** 10)
      const folds =
        0.5 +
        0.3 * Math.sin(8 * across + 2 * Math.sin(2.5 * along + seed)) +
        0.2 * Math.sin(5 * along + 3 * across + 2 * seed)
      const heap = 1 - 0.65 * along ** 2
      return [
        (width / 2) * along * (1 - 0.05 * across ** 2),
        height * edge * heap * (0.3 + 0.7 * folds),
        (-depth / 2) * (across * pinch + bend) * 0.92,
      ]
    },
    (u) =>
      [2, 3, 5, 30, 32, 33].includes(Math.floor(u * 36)) ? stripe : color,
  )

const towels = () => [
  towel([0.84, 0.6, 0.2], 1, [CLOTH.white, CLOTH.blue]).rotateY(0.12),
  towel([0.52, 0.4, 0.17], 4, [CLOTH.blue, CLOTH.white])
    .rotateY(-0.9)
    .translate(0.12, 0.07, 0),
]

/** An empty one on its side. */
const bottle = () => {
  const turned = (profile: readonly Corner[], color: number) =>
    spindle(ORIGIN, profile, color, 18)
  const wide = 0.085
  return [
    cover(
      turned(
        [
          [0, 0],
          [wide - 0.01, 0],
          [wide, 0.015],
          [wide, 0.28],
          [0.032, 0.37],
          [0.03, 0.48],
        ],
        GLASS,
      ),
      ...(["plain", 2] as const),
    ),
    turned(
      [
        [wide + 0.002, 0.08],
        [wide + 0.002, 0.22],
      ],
      0xf6e7c1,
    ),
    turned(
      [
        [0.034, 0.41],
        [0.036, 0.485],
        [0.02, 0.485],
      ],
      0xc23a34,
    ),
  ].map((shape) =>
    shape
      .translate(0, -0.243, 0)
      .rotateZ(-Math.PI / 2)
      .rotateY(0.25)
      .translate(0, wide + 0.003, 0)
      .scale(ENLARGED, ENLARGED, ENLARGED),
  )
}

/** With what is left of a breakfast. */
const tray = () => {
  const [width, depth] = [0.78, 0.48]
  const wood = (area: Area, height: number, color: number) =>
    varnished(block(area, 0, height, color, 0))
  const rim = 0.03
  const [west, north] = [-width / 2, -depth / 2]
  const along = { x: west, width, depth: rim }
  const across = { z: north, width: rim, depth }
  const china = (x: number, z: number, profile: readonly Corner[]) =>
    glazed(spindle({ x, z }, profile, CHINA, 22))
  return [
    wood({ x: west, z: north, width, depth }, 0.025, 0xb5402c),
    wood({ ...along, z: north }, 0.07, 0xfaf0d6),
    wood({ ...along, z: -north - rim }, 0.07, 0xfaf0d6),
    wood({ ...across, x: west }, 0.07, 0xfaf0d6),
    wood({ ...across, x: -west - rim }, 0.07, 0xfaf0d6),
    china(-0.15, 0, [
      [0.1, 0.027],
      [0.185, 0.055],
      [0.185, 0.062],
      [0.11, 0.04],
      [0, 0.04],
    ]),
    // A crust, and crumbs
    block(
      { x: -0.21, z: -0.07, width: 0.12, depth: 0.07 },
      ...([0.042, 0.035, 0xb9783f, 0.015] as const),
    ).rotateY(0.1),
    block(
      { x: -0.1, z: 0.03, width: 0.03, depth: 0.03 },
      ...([0.042, 0.012, 0xb9783f, 0] as const),
    ),
    china(0.2, -0.06, [
      [0, 0.027],
      [0.05, 0.027],
      [0.085, 0.09],
      [0.092, 0.15],
      [0.08, 0.15],
      [0.07, 0.07],
      [0, 0.06],
    ]),
    polished(
      rod(
        [
          [0.08, 0.045, 0.15],
          [0.32, 0.045, 0.12],
        ],
        ...([0.012, 0xd5dbe0, 1] as const),
      ),
    ),
  ].map((shape) => shape.rotateY(-0.12).scale(ENLARGED, ENLARGED, ENLARGED))
}

const SHAPES: Readonly<Record<Litter["kind"], () => BufferGeometry[]>> = {
  ...{ towels, pillow, bottle, tray },
  ...LEFTOVERS,
}

/** Every kind of thing that guests leave on a floor. */
export const LITTER_KINDS = Object.keys(SHAPES) as Litter["kind"][]

/** Lies on top of any rug. */
const onRug = (shape: BufferGeometry) =>
  shape.translate(0, RUG_HEIGHT + 0.002, 0)

/** What lies in an area, by its kind: on top of any rug. */
export const litterShape = (kind: Litter["kind"], area: Area) => {
  const { x, z } = middleOf(area)
  return join(SHAPES[kind]()).translate(x, RUG_HEIGHT + 0.002, z)
}

/**
 * A clean towel from the supply closet, folded, with a stripe across it: from the
 * height that it is held at up, or on top of any rug.
 */
export const foldedTowel = () => {
  const [width, depth, fold] = [0.46, 0.34, 0.07]
  const layer = (bottom: number, less: number) =>
    block(
      {
        ...{ x: -width / 2 + less, z: -depth / 2 + less },
        ...{ width: width - 2 * less, depth: depth - less },
      },
      ...([bottom, fold, CLOTH.white, 0.03] as const),
    )
  const stripe = block(
    { x: width / 2 - 0.15, z: -depth / 2 - 0.004, width: 0.07, depth },
    ...([0.004, 2 * fold, CLOTH.blue, 0.03] as const),
  )
  return onRug(
    join([layer(0, 0), layer(fold, 0.008), stripe.translate(0, 0.004, 0)]),
  )
}

/** The linen that a bed was stripped of: sheets in a heap. */
export const usedLinen = () =>
  onRug(
    join([
      towel([1, 0.74, 0.3], 2, [CLOTH.white, CLOTH.pale]).rotateY(0.1),
      towel([0.7, 0.5, 0.22], 5, [CLOTH.pale, CLOTH.white])
        .rotateY(-0.7)
        .translate(-0.08, 0.13, 0.02),
    ]),
  )

/** The same out of the washer: twisted together, and darker as it is wet. */
export const wetLinen = () =>
  onRug(
    join([
      towel([0.86, 0.5, 0.26], 3, [0xa9bfcc, 0x8fa9b8]).rotateY(0.35),
      towel([0.62, 0.42, 0.2], 6, [0x8fa9b8, 0xa9bfcc])
        .rotateY(-0.5)
        .translate(0.05, 0.14, 0),
    ]),
  )

/** A heap of towels, smaller than one of sheets, with stripes. */
const heapOfTowels = (colors: readonly [number, number]) =>
  onRug(
    join([
      towel([0.62, 0.46, 0.16], 1, colors).rotateY(0.4),
      towel([0.46, 0.36, 0.13], 4, colors)
        .rotateY(-0.9)
        .translate(0.06, 0.08, 0.03),
    ]),
  )

/** The used towels of who has left, and the same out of the washer. */
export const usedTowels = () => heapOfTowels([CLOTH.white, CLOTH.blue])
export const wetTowels = () => heapOfTowels([0x8fa9b8, 0x3f6188])

/** Clean sheets from the supply closet, folded flat, one on another. */
export const cleanLinen = () => {
  const [width, depth, fold] = [0.62, 0.44, 0.06]
  return onRug(
    join(
      [CLOTH.white, CLOTH.pale, CLOTH.white, CLOTH.pale].map((color, i) =>
        block(
          {
            x: -width / 2,
            z: -depth / 2,
            width,
            depth: depth - 0.01 * (i % 2),
          },
          ...([i * fold, fold - 0.004, color, 0.025] as const),
        ),
      ),
    ),
  )
}

/** The dark green of a bin bag, light enough to be seen at night. */
const BAG = 0x34503e

/** A plump, shiny sack, tied at the top, this high and with a knot of this size. */
const sack = (area: Area, height: number, knot: number) => {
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
      BAG,
      20,
    ),
  ).scale(1, 1, squash)
  // The knot, and its two ears
  const ear = (lean: number) =>
    ball(ORIGIN, 0, 0.035, BAG, 1.4)
      .rotateZ(lean)
      .translate(-0.05 * Math.sign(lean), 0.06, 0)
  const top = [ball(ORIGIN, 0.025, 0.04, BAG, 0.9), ear(0.5), ear(-0.5)].map(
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

/**
 * The big bin in the street, where bags go: a steel one on wheels, dark green
 * under a lid, with ribs down its front and a bar to push it by.
 */
export const bigBin = ({ x, z, width, depth }: Area) => {
  const steel = { body: 0x2f5a46, lid: 0x24473a, dark: 0x1c1f1d }
  const lid = { bottom: 1.02, height: 0.07 }
  const wheel = 0.08
  const body = {
    x: x + 0.06,
    z: z + 0.04,
    width: width - 0.12,
    depth: depth - 0.1,
  }
  const ribs = [0.2, 0.4, 0.6, 0.8].map((share) =>
    block(
      {
        ...{ x: body.x + share * body.width - 0.03, z: body.z + body.depth },
        ...{ width: 0.06, depth: 0.03 },
      },
      ...([
        2 * wheel + 0.06,
        lid.bottom - 2 * wheel - 0.16,
        steel.body,
        0,
      ] as const),
    ),
  )
  const wheels = [0.12, body.width - 0.12].flatMap((along) =>
    [body.z + 0.12, body.z + body.depth - 0.12].map((across) =>
      ball({ x: body.x + along, z: across }, wheel, wheel, steel.dark),
    ),
  )
  const bar = z + depth - 0.09
  return [
    cover(
      block(body, 2 * wheel - 0.02, lid.bottom - 2 * wheel + 0.02, steel.body),
      ...(["plain", 0.45] as const),
    ),
    ...ribs.map((rib) => cover(rib, "plain", 0.45)),
    cover(
      block(
        { x, z, width, depth: depth - 0.02 },
        ...([lid.bottom, lid.height, steel.lid] as const),
      ),
      ...(["plain", 0.3] as const),
    ),
    ...wheels.map((each) => cover(each, "plain", 0.2)),
    cover(
      rod(
        [
          [body.x + 0.15, lid.bottom - 0.12, bar - 0.04],
          [body.x + 0.15, lid.bottom - 0.12, bar],
          [body.x + body.width - 0.15, lid.bottom - 0.12, bar],
          [body.x + body.width - 0.15, lid.bottom - 0.12, bar - 0.04],
        ],
        ...([0.02, 0x8d948f, 6] as const),
      ),
      ...(["plain", 1] as const),
    ),
  ]
}
