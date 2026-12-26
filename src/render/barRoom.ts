import type { BufferGeometry } from "three"
import type { RoomMap } from "@/src/sim/world"
import { areaOf } from "./areas"
import { COUNTER } from "./kitchen"
import { randomFrom } from "@/src/shared/sim/random"
import { CONFIG } from "@/src/sim/config"
import { chair } from "./seats"
import {
  ball,
  block,
  BRASS,
  cover,
  cutout,
  glazed,
  IRON,
  join,
  polished,
  post,
  rod,
  spindle,
  turnedSouth,
  varnished,
  type Area,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * What stands in the bar: shelves of bottles before a mirror along its back wall, a sink
 * beside them, the counter with its brass rail and taps, stools, small tables, a jukebox, and
 * a dartboard on the wall. What is made and used there is drawn in barView.ts.
 */

const WOOD = { body: 0x5a2a1e, front: 0x7d3d28, dark: 0x381813 }
const CHROME = 0xc9cdd0
const LEATHER = 0x8c2f2a

/** How high the counter is, and the shelves over the worktop behind it. */
export const BAR_TOP = 0.98
const SHELVES = [1.07, 1.37] as const
const HEAD = 1.67

const wood = (...args: Parameters<typeof block>) => varnished(block(...args))
const upright = (...args: Parameters<typeof block>) =>
  varnished(block(...args), true)

/** What there is in a bottle, seen through its glass, and its label. */
const BOTTLES = [
  { glass: 0xb8742a, label: 0xf4e6c8 },
  { glass: 0x3f7a4a, label: 0xf0d98c },
  { glass: 0xd9e4e2, label: 0x3f78b0 },
  { glass: 0x9a3a34, label: 0xf4e6c8 },
  { glass: 0x6b4a8a, label: 0xe8c14a },
  { glass: 0xe0a63f, label: 0x9a3a34 },
  { glass: 0x2f5a6b, label: 0xf4e6c8 },
] as const

/** A bottle that stands here, this tall, with its label round it. */
export const bottle = (
  spot: Readonly<{ x: number; z: number }>,
  bottom: number,
  tall: number,
  { glass, label }: (typeof BOTTLES)[number],
  wide = 0.045,
): BufferGeometry[] => [
  glazed(
    spindle(
      spot,
      [
        [wide, bottom],
        [wide, bottom + 0.6 * tall],
        [0.36 * wide, bottom + 0.76 * tall],
        [0.34 * wide, bottom + 0.97 * tall],
        [0, bottom + tall],
      ],
      ...([glass, 8] as const),
    ),
  ),
  cover(
    spindle(
      spot,
      [
        [1.05 * wide, bottom + 0.16 * tall],
        [1.05 * wide, bottom + 0.46 * tall],
      ],
      ...([label, 8] as const),
    ),
    ...(["plain", 0.2] as const),
  ),
]

/** Cupboards under a worktop, this wide. */
const under = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const doors = Math.max(2, Math.round(width / 0.7))
  const wide = (width - 0.08) / doors
  return [
    wood(
      { x: x + 0.02, z: z + 0.02, width: width - 0.04, depth: depth - 0.1 },
      ...([0, COUNTER - 0.05, WOOD.body, 0.01] as const),
    ),
    ...Array.from({ length: doors }, (_, i) =>
      upright(
        {
          x: x + 0.04 + i * wide + 0.025,
          z: z + depth - 0.1,
          width: wide - 0.05,
          depth: 0.03,
        },
        ...([0.1, COUNTER - 0.24, WOOD.front, 0.012] as const),
      ),
    ),
    wood(
      { x: x + 0.005, z: z + 0.02, width: width - 0.01, depth: depth - 0.04 },
      ...([COUNTER - 0.05, 0.05, WOOD.front, 0.015] as const),
    ),
  ]
}

/** Rows of bottles on two shelves before a mirror, in a dark frame with a cornice. */
export const bottles = (area: Area): BufferGeometry[] => {
  const { x, z, width } = area
  const random = randomFrom(11)
  const row = (bottom: number) => {
    const all = Math.floor((width - 0.3) / 0.15)
    return Array.from({ length: all }, (_, i) => {
      // A gap here and there, as some have been drunk
      if (random() < 0.08) return []
      const kind = BOTTLES[Math.floor(random() * BOTTLES.length)]
      const spot = { x: x + 0.2 + i * 0.15, z: z + 0.2 + 0.02 * random() }
      return bottle(spot, bottom, 0.22 + 0.06 * random(), kind)
    }).flat()
  }
  return [
    ...under(area),
    // The mirror, with a streak across it here and there
    glazed(
      block(
        { x: x + 0.08, z: z + 0.02, width: width - 0.16, depth: 0.02 },
        ...([COUNTER, HEAD - COUNTER, 0x8fa9ad, 0] as const),
      ),
    ),
    ...[0.16, 0.2, 0.55, 0.62, 0.86].map((share, i) => {
      const from = x + share * width
      const wide = i % 2 === 0 ? 0.14 : 0.05
      return glazed(
        cutout(
          [
            [from, COUNTER + 0.02],
            [from + wide, COUNTER + 0.02],
            [from + wide + 0.35, HEAD],
            [from + 0.35, HEAD],
          ],
          ...([z + 0.041, 0.001, 0xb9cfd1] as const),
        ),
      )
    }),
    ...SHELVES.map((up) =>
      wood(
        { x: x + 0.06, z: z + 0.04, width: width - 0.12, depth: 0.28 },
        ...([up - 0.03, 0.03, WOOD.front, 0.008] as const),
      ),
    ),
    ...SHELVES.flatMap(row),
    // Posts at both ends and in between, and what they carry
    ...[0, 1 / 3, 2 / 3, 1].map((share) =>
      upright(
        {
          x: x + 0.002 + share * (width - 0.094),
          z: z + 0.02,
          width: 0.09,
          depth: 0.32,
        },
        ...([COUNTER, HEAD - COUNTER, WOOD.body, 0.015] as const),
      ),
    ),
    wood(
      { x: x + 0.005, z: z + 0.02, width: width - 0.01, depth: 0.38 },
      ...([HEAD, 0.07, WOOD.front, 0.02] as const),
    ),
  ]
}

/** A basin let into the worktop, and a mat beside it for clean glasses. */
export const barSink = (area: Area): BufferGeometry[] => {
  const { x, z } = area
  const rim = { x: x + 0.12, z: z + 0.16, width: 0.8, depth: 0.46 }
  const spout = { x: rim.x + 0.4, z: z + 0.1 }
  return [
    ...under(area),
    polished(block(rim, ...([COUNTER, 0.035, CHROME, 0.015] as const))),
    glazed(
      block(
        {
          ...{ x: rim.x + 0.05, z: rim.z + 0.05 },
          ...{ width: rim.width - 0.1, depth: rim.depth - 0.1 },
        },
        ...([COUNTER + 0.032, 0.008, 0x7fa9b8, 0] as const),
      ),
    ),
    polished(
      rod(
        [
          [spout.x, COUNTER, spout.z],
          [spout.x, COUNTER + 0.24, spout.z],
          [spout.x, COUNTER + 0.3, spout.z + 0.1],
          [spout.x, COUNTER + 0.22, spout.z + 0.18],
        ],
        ...([0.02, CHROME] as const),
      ),
    ),
    cover(
      block(
        { x: x + 1.08, z: z + 0.14, width: 1.02, depth: 0.52 },
        ...([COUNTER, 0.02, 0x33433c, 0.008] as const),
      ),
      ...(["plain", 0.2] as const),
    ),
  ]
}

/** Panelled, with a thick top that is worn pale at its edge, and a brass rail for feet. */
export const barCounter = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const front = z + depth - 0.16
  const panels = Math.round(width / 0.8)
  const wide = (width - 0.1) / panels
  const rail = { up: 0.17, z: front + 0.13 }
  return [
    wood(
      { x, z: z + 0.1, width, depth: depth - 0.26 },
      ...([0, BAR_TOP - 0.07, WOOD.body, 0.01] as const),
    ),
    ...Array.from({ length: panels }, (_, i) =>
      upright(
        {
          ...{ x: x + 0.05 + i * wide + 0.05, z: front },
          ...{ width: wide - 0.1, depth: 0.03 },
        },
        ...([0.24, BAR_TOP - 0.44, WOOD.front, 0.014] as const),
      ),
    ),
    wood(
      { x, z: z + 0.08, width, depth: depth - 0.2 },
      ...([0, 0.12, WOOD.dark, 0.01] as const),
    ),
    wood(
      { x: x + 0.005, z: z + 0.005, width: width - 0.01, depth: depth - 0.01 },
      ...([BAR_TOP - 0.07, 0.07, 0x8a4a2f, 0.028] as const),
    ),
    polished(
      rod(
        [
          [x + 0.05, rail.up, rail.z],
          [x + width - 0.02, rail.up, rail.z],
        ],
        ...([0.022, BRASS, 1] as const),
      ),
    ),
    ...Array.from({ length: panels + 1 }, (_, i) =>
      polished(
        block(
          {
            x: x + 0.04 + i * wide,
            z: front + 0.02,
            width: 0.025,
            depth: 0.12,
          },
          ...([rail.up - 0.012, 0.024, BRASS, 0] as const),
        ),
      ),
    ),
  ]
}

/** The column that beer comes from, around the middle of its foot. */
export const beerTap = (): BufferGeometry[] => [
  polished(
    spindle(
      { x: 0, z: 0 },
      [
        [0.11, 0],
        [0.11, 0.02],
        [0.05, 0.05],
        [0.042, 0.3],
        [0.06, 0.33],
        [0.06, 0.37],
        [0, 0.41],
      ],
      ...([BRASS, 16] as const),
    ),
  ),
  // Its spout, on the side of who serves
  polished(
    rod(
      [
        [0, 0.33, 0],
        [0, 0.34, -0.12],
        [0, 0.28, -0.16],
      ],
      ...([0.018, BRASS] as const),
    ),
  ),
  // And what drips from it
  polished(
    block(
      { x: -0.14, z: -0.3, width: 0.28, depth: 0.2 },
      ...([0, 0.015, CHROME, 0.005] as const),
    ),
  ),
]

/** What one pulls it by. */
export const tapHandle = (): BufferGeometry[] => [
  varnished(
    spindle(
      { x: 0, z: 0 },
      [
        [0.012, 0],
        [0.018, 0.06],
        [0.034, 0.17],
        [0.026, 0.21],
        [0, 0.22],
      ],
      ...([0x9a2f2a, 12] as const),
    ),
    true,
  ),
]

/** Round and red, on one brass leg. */
export const barStool = (area: Area): BufferGeometry[] => {
  const spot = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
  const ring: Corner[] = [
    [0.15, 0.24],
    [0.165, 0.25],
    [0.15, 0.26],
  ]
  return [
    polished(
      spindle(
        spot,
        [
          [0.2, 0],
          [0.2, 0.02],
          [0.07, 0.05],
          [0.03, 0.09],
          [0.03, STOOL - 0.08],
        ],
        ...([CHROME, 18] as const),
      ),
    ),
    polished(spindle(spot, ring, ...([CHROME, 18] as const))),
    polished(post(spot, ...([0.2, 0.2, STOOL - 0.1, 0.04, BRASS] as const))),
    cover(
      spindle(
        spot,
        [
          [0.2, STOOL - 0.06],
          [0.215, STOOL - 0.03],
          [0.19, STOOL],
          [0, STOOL + 0.012],
        ],
        ...([LEATHER, 20] as const),
      ),
      ...(["plain", 0.6] as const),
    ),
  ]
}
/** How high its seat is. */
export const STOOL = 0.68

/** How high a table in the bar is, and the chairs there, as a share of any other. */
export const TABLE_TOP = 0.66
const LOW_CHAIR = 0.8

/** A round table with a candle in a glass, and a chair at its west and its east. */
export const barTable = (area: Area): BufferGeometry[] => {
  const { x, z, width, depth } = area
  const middle = { x: x + width / 2, z: z + depth / 2 }
  const at = (chairX: number, turn: number) =>
    chair({ x: -0.5, z: -0.36, width: 1, depth: 1 }).map((shape) =>
      shape.scale(1, LOW_CHAIR, 1).rotateY(turn).translate(chairX, 0, middle.z),
    )
  return [
    // Their backs are away from the table.
    ...at(x + 0.5, -Math.PI / 2 + 0.2),
    ...at(x + width - 0.5, Math.PI / 2 + 0.2),
    cover(
      spindle(
        middle,
        [
          [0, 0],
          [0.22, 0],
          [0.2, 0.03],
          [0.04, 0.07],
          [0.035, TABLE_TOP - 0.05],
        ],
        ...([IRON, 14] as const),
      ),
      ...(["plain", 0.8] as const),
    ),
    varnished(
      spindle(
        middle,
        [
          [0, TABLE_TOP - 0.05],
          [0.41, TABLE_TOP - 0.05],
          [0.44, TABLE_TOP - 0.025],
          [0.42, TABLE_TOP],
          [0, TABLE_TOP],
        ],
        ...([WOOD.front, 28] as const),
      ),
    ),
    glazed(
      spindle(
        middle,
        [
          [0.05, TABLE_TOP],
          [0.06, TABLE_TOP + 0.07],
          [0.05, TABLE_TOP + 0.075],
          [0.04, TABLE_TOP + 0.02],
        ],
        ...([0xc8503c, 12] as const),
      ),
    ),
  ]
}

/** An old one with a round top, which plays from its left wall into the room. */
export const jukebox = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const half = depth / 2 - 0.06
  const [middle, up, deep] = [z + depth / 2, 0.92, width - 0.12]
  const outline = (by: number): Corner[] => [
    [-half + by, 0.05 + by],
    [half - by, 0.05 + by],
    ...Array.from({ length: 13 }, (_, i): Corner => {
      const turn = (Math.PI * i) / 12
      return [(half - by) * Math.cos(turn), up + (half - by) * Math.sin(turn)]
    }),
  ]
  /** Built facing south, and then turned to the room */
  const placed = (shape: BufferGeometry) =>
    shape.rotateY(Math.PI / 2).translate(x + 0.04, 0, middle)
  return [
    // It stands on a foot.
    placed(
      wood(
        { x: 0.1 - half, z: 0.05, width: 2 * half - 0.2, depth: deep - 0.1 },
        ...([0, 0.06, WOOD.dark, 0.01] as const),
      ),
    ),
    placed(varnished(cutout(outline(0), 0, deep, WOOD.front), true)),
    placed(glazed(cutout(outline(0.13), deep, 0.012, 0x2c1a1c))),
    // The records in it, and the buttons under them
    ...[-0.2, -0.1, 0, 0.1, 0.2].map((off, i) =>
      placed(
        glazed(
          block(
            { x: off - 0.035, z: deep + 0.012, width: 0.07, depth: 0.01 },
            ...([0.86, 0.22, i % 2 === 0 ? 0xf4e6c8 : 0xd9574a, 0] as const),
          ),
        ),
      ),
    ),
    placed(
      polished(
        block(
          { x: -0.32, z: deep, width: 0.64, depth: 0.08 },
          ...([0.68, 0.05, CHROME, 0.012] as const),
        ),
      ),
    ),
    // Where the sound comes out
    ...[0, 1, 2, 3, 4].map((i) =>
      placed(
        polished(
          block(
            { x: -0.28, z: deep + 0.012, width: 0.56, depth: 0.012 },
            ...([0.24 + 0.08 * i, 0.03, BRASS, 0] as const),
          ),
        ),
      ),
    ),
  ]
}

/** What shines of it: a tube round its edge, of two colours. */
const jukeboxTubes = ({ x, z, width, depth }: Area): BufferGeometry[] => {
  const [half, up] = [depth / 2 - 0.115, 0.92]
  const at = x + 0.04 + width - 0.12 + 0.02
  const middle = z + depth / 2
  const arch = Array.from({ length: 9 }, (_, i) => {
    const turn = (Math.PI * i) / 8
    return [
      ...([at, up + half * Math.sin(turn)] as const),
      middle + half * Math.cos(turn),
    ] as const
  })
  return [
    rod(arch, 0.03, 0xffb347, 24),
    ...[-half, half].map((off) =>
      rod(
        [
          [at, 0.16, middle + off],
          [at, up, middle + off],
        ],
        ...([0.03, 0xff5f6d, 1] as const),
      ),
    ),
  ]
}

/** What shines by itself in the bar: strips over its bottles, a candle on each table, the jukebox. */
export const barGlow = (room: RoomMap): BufferGeometry[] =>
  room.furniture.flatMap((piece) => {
    const area = areaOf(piece, CONFIG)
    const { x, z, width, depth } = area
    switch (piece.kind) {
      case "bottles":
        return [...SHELVES, HEAD].map((up) =>
          block(
            { x: x + 0.1, z: z + 0.045, width: width - 0.2, depth: 0.02 },
            ...([up - 0.055, 0.022, 0xffc06a, 0] as const),
          ),
        )
      case "bartable":
        return [
          ball(
            { x: x + width / 2, z: z + depth / 2 },
            ...([TABLE_TOP + 0.085, 0.022, 0xffcf7a, 1.7] as const),
          ),
        ]
      case "jukebox":
        return jukeboxTubes(area)
      default:
        return []
    }
  })

/** Rings of black, cream, red and green, with two darts in it, on a cork backing. */
export const dartboard = (width: number): BufferGeometry[] => {
  const radius = width / 2 / 1.16
  // Over the keys in people's hands, as all on that wall
  const middle = 1.31 + width / 2
  const disc = (out: number, share: number, color: number, thick = 0.004) =>
    cover(
      turnedSouth(
        [0, middle, out],
        [
          [share * radius, 0],
          [share * radius, thick],
          [0, thick],
        ],
        ...([color, 32] as const),
      ),
      ...(["plain", 0.15] as const),
    )
  /** One of twenty, between so far from the middle and so far */
  const wedge = (i: number, from: number, to: number, color: number) => {
    const [one, other] = [i - 0.5, i + 0.5].map((at) => (Math.PI * at) / 10)
    const corner = (turn: number, far: number): Corner => [
      far * radius * Math.sin(turn),
      middle + far * radius * Math.cos(turn),
    ]
    return cover(
      cutout(
        [
          corner(other, from),
          corner(other, to),
          corner(one, to),
          corner(one, from),
        ],
        ...([0.054, 0.003, color] as const),
      ),
      ...(["plain", 0.15] as const),
    )
  }
  const dart = (right: number, up: number, color: number) => [
    polished(
      rod(
        [
          [right, up, 0.055],
          [right + 0.01, up + 0.01, 0.14],
        ],
        ...([0.009, CHROME, 1] as const),
      ),
    ),
    ball({ x: right + 0.012, z: 0.165 }, up + 0.012, 0.024, color),
  ]
  return [
    disc(0, 1.16, WOOD.dark, 0.03),
    disc(0.03, 1, 0x1d1b1c, 0.022),
    ...Array.from({ length: 20 }, (_, i) => [
      wedge(i, 0.12, 0.76, i % 2 === 0 ? 0x26221f : 0xeadfbe),
      ...[
        [0.4, 0.47],
        [0.72, 0.79],
      ].map(([from, to]) =>
        wedge(i, from, to, i % 2 === 0 ? 0xb03430 : 0x3f7a4a).translate(
          ...([0, 0, 0.002] as const),
        ),
      ),
    ]).flat(),
    disc(0.056, 0.12, 0x3f7a4a),
    disc(0.06, 0.055, 0xb03430),
    ...dart(0.07, middle + 0.1, 0xe0a63f),
    ...dart(-0.05, middle - 0.03, 0x3f78b0),
  ]
}

/** All of the tap that never moves, joined. */
export const beerTapShape = (): BufferGeometry => join(beerTap())
