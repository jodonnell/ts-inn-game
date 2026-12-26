import type { BufferGeometry } from "three"
import { smooth } from "./easing"
import { inset, middleOf } from "./areas"
import {
  block,
  cover,
  mixed,
  post,
  spindle,
  surface,
  varnished,
  WALNUT,
  type Area,
  type Corner,
  type Corner3,
} from "./shapes"

/*
 * What was never thrown away, and is stored where the next stairs would begin: old
 * furniture under dust sheets, with what is too long for them sticking out.
 */

/** Linen that was white once, and is darker in its folds */
const SHEET = { cloth: 0xc9bfaa, fold: 0xaca18b }
const GOLD = 0xb98b3c

const matt = (shape: BufferGeometry) => cover(shape, "plain", 0)

/** How round the corners of what is under a sheet are: 2 is a circle. */
const SQUARE = 5
/** How far a sheet stands out at its hem, and its folds do more than that */
const HEM = { out: 0.04, fold: 0.075 }

/** From 0 to 1 while something goes from the one to the other */
const rising = (from: number, to: number, at: number) =>
  smooth((at - from) / (to - from))

type Draped = Readonly<{
  /** How high its hem is, about */
  hem: number
  /** How many folds it has all around */
  folds: number
  /** How high what is under it is, from -1 in the west to 1 in the east, and so to the south */
  top: (east: number, south: number) => number
}>

/** A sheet that hangs over something, and covers this much of the floor with its folds. */
const sheet = (area: Area, { hem, folds, top }: Draped) => {
  const { x, z } = middleOf(area)
  const by = HEM.out + HEM.fold
  const [half, deep] = [area.width / 2 - by, area.depth / 2 - by]
  /** From the hem up to the edge, and then from there to the middle */
  const [hanging, lying] = [3, 5]
  const at = (u: number, v: number): Corner3 => {
    // From behind it, where nobody sees the seam
    const turn = -2 * Math.PI * u - 0.75 * Math.PI
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const far = (Math.abs(c) ** SQUARE + Math.abs(s) ** SQUARE) ** (-1 / SQUARE)
    const [east, south] = [c * far, s * far]
    const row = Math.round(v * (hanging + lying))
    if (row > hanging) {
      const share = 1 - ((row - hanging) / lying) ** 1.3
      return [
        x + half * east * share,
        top(east * share, south * share),
        z + deep * south * share,
      ]
    }
    const down = 1 - row / hanging
    const wave = Math.cos(2 * Math.PI * folds * u)
    const out = down * (HEM.out + HEM.fold * wave)
    const edge = top(east, south) - 0.05
    // It hangs lowest at its corners.
    const low = hem + 0.03 * wave - 0.05 * (Math.hypot(east, south) - 1)
    return [
      x + east * half + (east / far) * out,
      edge + (low - edge) * down,
      z + south * deep + (south / far) * out,
    ]
  }
  return matt(
    surface(4 * folds, hanging + lying, at, (u, v) => {
      if (v > hanging / (hanging + lying)) return SHEET.cloth
      const wave = Math.cos(2 * Math.PI * folds * u)
      return mixed(SHEET.cloth, SHEET.fold, 0.5 - 0.5 * wave)
    }),
  )
}

/** Square legs under the corners of an area, down to the floor. */
const legs = (area: Area, high: number, thick: number) =>
  [area.x, area.x + area.width - thick].flatMap((x) =>
    [area.z, area.z + area.depth - thick].map((z) =>
      varnished(
        block({ x, z, width: thick, depth: thick }, 0, high, WALNUT.front, 0),
        true,
      ),
    ),
  )

/** With its back to the north, and an arm to each side */
const armchair = (area: Area) => [
  sheet(area, {
    ...{ hem: 0.1, folds: 12 },
    top: (east, south) =>
      Math.max(
        0.52,
        0.52 + 0.24 * rising(0.5, 0.75, Math.abs(east)),
        1.08 - 0.56 * rising(-0.6, -0.2, south),
      ),
  }),
  ...legs(inset(area, 0.17), 0.2, 0.09),
]

/** One without arms, on thin legs that are seen under the sheet */
const chair = (area: Area) => [
  sheet(area, {
    ...{ hem: 0.33, folds: 9 },
    top: (_, south) => 0.98 - 0.46 * rising(-0.55, -0.2, south),
  }),
  ...legs(inset(area, 0.13), 0.5, 0.055),
]

const chest = (area: Area) => [
  sheet(area, { hem: 0.12, folds: 10, top: () => 0.62 }),
  ...legs(inset(area, 0.17), 0.2, 0.09),
]

/** One that stands on the floor, with its shade as it always was */
const lamp = (x: number, z: number) => {
  const shade = 0xb4694a
  return [
    varnished(post({ x, z }, 0.15, 0.13, 0, 0.05, WALNUT.dark)),
    varnished(post({ x, z }, 0.026, 0.02, 0.05, 1.25, WALNUT.front)),
    matt(
      spindle(
        { x, z },
        [
          [0.27, 1.22],
          [0.265, 1.26],
          [0.15, 1.6],
          [0, 1.6],
        ],
        shade,
        14,
      ),
    ),
  ]
}

/** A picture in its frame that leans askew, so that a corner of it is up. */
const picture = (x: number, z: number) => {
  const [width, tall, edge] = [0.75, 0.62, 0.075]
  const flat = (by: number, out: number, color: number) =>
    block(
      {
        ...{ x: by - width / 2, z: out },
        ...{ width: width - 2 * by, depth: 0.03 },
      },
      by - tall / 2,
      tall - 2 * by,
      color,
      0,
    )
  return [
    cover(flat(0, 0, GOLD), "plain", 0.6),
    matt(flat(edge, 0.008, 0x4f6d74)),
  ].map((shape) => shape.rotateZ(0.5).translate(x, 0.68, z))
}

/** A rug that is rolled up and lies along the front, with its end to the east. */
const rug = (area: Area) => {
  const { z } = middleOf(area)
  const radius = area.depth / 2 - 0.002
  /** Turned on its side, so wide at each of these places along it */
  const turned = (color: number, ...profile: Corner[]) =>
    matt(
      spindle({ x: 0, z: 0 }, profile, color, 14)
        .rotateZ(-Math.PI / 2)
        .translate(area.x, radius, z),
    )
  const [red, gold] = [0x7d3a3c, 0xc79a52]
  const long = area.width - 0.01
  return [
    turned(red, [radius, 0], [radius, long]),
    // Its end, coil by coil
    ...[1, 0.74, 0.5, 0.24].map((share, i) => {
      const end = long + 0.003 * i
      return turned(i % 2 ? gold : red, [share * radius, end], [0, end])
    }),
    ...[0.22, 0.74].map((share) =>
      turned(
        gold,
        [radius + 0.002, share * long],
        [radius + 0.002, share * long + 0.05],
      ),
    ),
  ]
}

/** One of cardboard, with tape over it and a label on its front */
const box = (area: Area, high: number) => {
  const { x, z, width, depth } = area
  const front = z + depth
  const label = { x: x + 0.32 * width, width: 0.5 * width }
  return [
    matt(block(area, 0, high, 0xa37c4e, 0)),
    matt(
      block(
        { x, z: z + depth / 2 - 0.05, width: width + 0.004, depth: 0.1 },
        ...([high - 0.12, 0.124, 0xcbb07c, 0] as const),
      ),
    ),
    matt(
      block(
        { ...label, z: front, depth: 0.006 },
        ...([high - 0.25, 0.17, 0xe6d7ae, 0] as const),
      ),
    ),
    // What is written on it
    ...[0.08, 0.15].map((down) =>
      matt(
        block(
          {
            ...{ x: label.x + 0.04, z: front + 0.006 },
            ...{ width: label.width - 0.08, depth: 0.003 },
          },
          ...([high - 0.055 - down, 0.025, 0x4a4038, 0] as const),
        ),
      ),
    ),
  ]
}

/** All of it, side by side along the front of its place. */
export const stored = (area: Area): BufferGeometry[] => {
  /** So far from its left end, and as far as the front */
  const from = (x: number, width: number, depth: number): Area => ({
    ...{ x: area.x + x, z: area.z + area.depth - depth, width, depth },
  })
  const back = area.z + area.depth - 1
  return [
    ...armchair(from(0, 1.2, 1)),
    ...lamp(area.x + 1.47, back + 0.4),
    ...chair(from(1.72, 0.85, 0.9)),
    ...picture(area.x + 3.25, back + 0.02),
    ...chest(from(2.65, 1.2, 0.9)),
    ...box({ ...from(4.05, 0.62, 0.95), depth: 0.55 }, 0.48),
    ...rug(from(3.95, 1.25, 0.24)),
  ]
}
