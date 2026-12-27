import { INN_AT, WINGS, type PartId } from "@/src/outside/town/sim/map/lakeside"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import type { Vec } from "./mason"
import { MOST_PARTS } from "./material"

/*
 * What the inn is put together from as one sees it from outside: many low roofs over the floor
 * plan that it has in there, each with walls of its own, as if a room had been built on
 * whenever there was money for one.
 */

/** Of the inn's walls, its woodwork, its curtains and its lamps. */
export const HOME = {
  ...{ plaster: 0xd9b888, wood: 0x6a4028, beam: 0x4a2c20, oak: 0x7a3a24 },
  ...{ ridge: 0x4a2c24, curtain: 0x9c2432, gold: 0xd9a441, gutter: 0x8a6a4c },
}
const PANEL = 0.86
/** How far a roof goes over its walls. */
const OVER = 0.3
/** Its roofs are lit by the moon only: see `isRoof` in material.ts. No house has this part. */
export const ROOF = MOST_PARTS - 1
/** A little light of their own keeps the shingles brown under a blue moon. */
const WARMTH = 0.2
/** Dark cedar, each roof a little other than the next */
const SHINGLES = [0x64483a, 0x563e34, 0x6e4e3c, 0x5c463c] as const

export type Block = Piece &
  Readonly<{
    /** Up to its roof, and how much higher that goes, along which way. */
    walls: number
    rises: number
    ridge: "east" | "south"
    /** Its northern end leans back by so much. */
    hip?: number
    /** Windows in its roof: so far along it, on its near or its far side. */
    skylights?: readonly (readonly [along: number, side: 1 | -1])[]
    /** Pipes and what cools the rooms, so far along it. */
    vents?: readonly number[]
    coolers?: readonly number[]
    part?: PartId
    /** It stands on another one, and begins so high up. */
    isUpstairs?: true
    from?: number
  }>

const ofInn = (
  [x, y, width, depth]: readonly [number, number, number, number],
  more: Omit<Block, keyof Piece>,
): Block => ({
  ...{ x: INN_AT.x + x, y: INN_AT.y + y, width, depth },
  ...more,
})

/** How far the lobby stands back behind its front door, for that to be seen. */
const BACK = 3
/** The front door's own piece of the lobby has no roof. */
export const ENTRY: Piece = ofInn([61.2, 12.5, 3.6, BACK], {
  ...{ walls: 0, rises: 0, ridge: "east" },
})
/** Low, with ferns on it, for who stands before the door to be seen over it. */
export const LEDGE: Block = ofInn([64.8, 12.5, 1.7, BACK], {
  ...{ walls: 0.8, rises: 0, ridge: "east" },
})
/** How high the floor above the wing is: over the walls of what it stands on. */
export const UPSTAIRS = 2.05
const EAST = { ridge: "east" } as const
const SOUTH = { ridge: "south" } as const
/** The wing, whose floor above has the same rooms again. */
const EAST_WING: readonly Block[] = [
  // Rooms 6, 8 and 10
  ofInn([72.5, 6.5, 17, 9], {
    ...{ walls: 2.05, rises: 1.05, ...EAST, vents: [5, 11.5] },
    skylights: [
      [4, -1],
      [11, 1],
    ],
  }),
  ofInn([89.5, 6.5, 17, 9], {
    ...{ walls: 2.05, rises: 1.15, ...EAST, vents: [12] },
    skylights: [
      [10.4, -1],
      [5, 1],
    ],
  }),
  ofInn([106.5, 6.5, 17, 9], {
    ...{ walls: 2.05, rises: 1.05, ...EAST, vents: [4.6] },
    skylights: [[8, 1]],
  }),
  ofInn([66.5, 15.5, 28, 5], {
    ...{ walls: 1.75, rises: 0.35, ...EAST, coolers: [16] },
    vents: [24],
  }),
  ofInn([94.5, 15.5, 29, 5], {
    ...{ walls: 1.75, rises: 0.35, ...EAST, coolers: [5, 20] },
    vents: [13],
  }),
  // Rooms 7 and 9
  ofInn([77.5, 20.5, 17, 9], {
    ...{ walls: 2, rises: 1, ...EAST, vents: [4] },
    skylights: [[11, 1]],
  }),
  ofInn([94.5, 20.5, 14.5, 9], {
    ...{ walls: 2.05, rises: 1.1, ...EAST, vents: [10] },
    skylights: [[5, 1]],
  }),
]
/** Up to the next floor, as wide as that has it */
const STAIRS = ofInn([67.5, 20.5, 10, 6], {
  ...{ walls: 2, rises: 0.8, ...EAST },
})

const PLACED: readonly Block[] = [
  // Rooms 5, 3 and 1, one after the other
  ofInn([0.5, 6.5, 17, 9.5], {
    ...{ walls: 2.05, rises: 1.05, ...EAST, vents: [5, 11.5] },
    skylights: [
      [3.4, -1],
      [12.8, -1],
      [8, 1],
    ],
  }),
  ofInn([17.5, 6.5, 17, 9.5], {
    ...{ walls: 2.35, rises: 1.05, ...EAST, vents: [13] },
    skylights: [
      [4, -1],
      [10.4, -1],
      [12, 1],
    ],
  }),
  ofInn([34.5, 6.5, 17, 9.5], {
    ...{ walls: 2.05, rises: 1.05, ...EAST, vents: [4.6] },
    skylights: [
      [3, -1],
      [12.6, -1],
      [7.4, 1],
    ],
  }),
  // The hallway along them
  ofInn([0.5, 16, 51, 4.5], {
    ...{ walls: 1.75, rises: 0.35, ...EAST, coolers: [6, 21, 37, 47] },
    vents: [13, 30],
  }),
  // The manager's room, beside the front door
  ofInn([51.5, 6.5, 9, 6], {
    ...{ walls: 2, rises: 0.75, ...SOUTH, hip: 1.6 },
    skylights: [[2.6, 1]],
  }),
  // The lobby, with what is to the west of its door
  ofInn([51.5, 12.5, 9.7, BACK], { walls: 1.95, rises: 0.3, ...EAST }),
  LEDGE,
  ofInn([51.5, 12.5 + BACK, 15, 11 - BACK], {
    ...{ walls: 2.1, rises: 1.2, ...SOUTH, hip: 2.4, vents: [3.4] },
    skylights: [[4, 1]],
  }),
  // Rooms 4 and 2
  ofInn([5.5, 20.5, 15.5, 9], {
    ...{ walls: 2.15, rises: 1, ...EAST, vents: [4] },
    skylights: [[10, 1]],
  }),
  ofInn([21, 20.5, 15.5, 9], {
    ...{ walls: 2.4, rises: 1, ...EAST, vents: [11] },
    skylights: [[5, 1]],
  }),
  ofInn([36.5, 20.5, 13, 8], {
    ...{ walls: 2, rises: 0.5, ...EAST, coolers: [9] },
  }),
  // The lean-to with the generator
  ofInn([39.5, 28.5, 4, 7], { walls: 1.6, rises: 0.3, ...SOUTH, vents: [2] }),
  ofInn([59.5, 23.5, 6, 6], { walls: 2, rises: 0.6, ...SOUTH }),
  ofInn([65.5, 26.5, 12, 3], { walls: 1.95, rises: 0.4, ...EAST }),
  ofInn([56.5, 29.5, 11, 7], {
    ...{ walls: 2.2, rises: 0.9, ...EAST, vents: [3, 7.4], coolers: [9] },
  }),
  ofInn([72.5, 29.5, 13, 8], {
    ...{ walls: 2.4, rises: 1.1, ...EAST, vents: [10] },
    skylights: [
      [3, 1],
      [7, 1],
    ],
  }),
  ...EAST_WING,
  STAIRS,
]

/** The part of the inn that something at this place is of, if that has to be bought. */
export const partAt = (at: Readonly<{ x: number; y: number }>) =>
  WINGS.find((wing) => !wing.isUpstairs && isInPiece(wing, at))?.part
export const BLOCKS: readonly Block[] = [
  ...PLACED.map((block) => {
    const { x, y, width, depth } = block
    const part = partAt({ x: x + width / 2, y: y + depth / 2 })
    return part ? { ...block, part } : block
  }),
  ...[...EAST_WING, STAIRS].map((block): Block => ({
    ...{ ...block, part: "secondFloor", isUpstairs: true, from: UPSTAIRS },
  })),
]
/** The blocks of a part, or without one those that are there from the first. */
export const blocksOf = (part?: PartId): readonly Block[] =>
  BLOCKS.filter((block) => block.part === part)

/** Of the stove in the lobby, of the ovens and of a room */
export const CHIMNEYS: readonly Readonly<{
  x: number
  z: number
  top: number
  part?: PartId
}>[] = (
  [
    [61, 14.4, 3.6],
    [65.1, 31.7, 3.6],
    [18.5, 11.5, 4.1],
  ] as const
).map(([x, y, top]) => {
  const at = { x: INN_AT.x + x, y: INN_AT.y + y }
  return { x: at.x, z: at.y, top, part: partAt(at) }
})

const wallsOf = ({ m }: Tools, block: Block) => {
  const { x, y, width, depth, walls } = block
  const [cx, cz] = [x + width / 2, y + depth / 2]
  const panel = Math.min(PANEL, walls)
  m.with({ layer: "planks", gloss: 0.3 }, () =>
    m.box([cx, 0, cz], [width, panel, depth], HOME.wood, { soft: 0 }),
  )
  // Logs, one over the other, along the walls that are seen
  m.with({ layer: "planks", gloss: 0.2 }, () => {
    for (let up = 0.14; up < panel; up += 0.27) {
      const [r, f] = [x + width, y + depth]
      m.rod(
        [
          [x, up, f],
          [r + 0.2, up, f],
        ],
        0.135,
        HOME.wood,
        6,
      )
      m.rod(
        [
          [r, up, f + 0.2],
          [r, up, y],
        ],
        0.135,
        HOME.wood,
        6,
      )
    }
  })
  if (walls <= PANEL) return
  m.with({ layer: "plaster" }, () =>
    m.box(
      [cx, PANEL, cz],
      [width - 0.08, walls - PANEL, depth - 0.08],
      HOME.plaster,
      { soft: 0 },
    ),
  )
  m.with({ layer: "planks" }, () => {
    m.box(
      [cx, PANEL - 0.05, cz],
      [width + 0.08, 0.12, depth + 0.08],
      HOME.beam,
      { soft: 0.02 },
    )
    // Posts at the corners, and along the walls that are seen
    const post = (px: number, pz: number) =>
      m.post([px, 0, pz], 0.14, walls, HOME.beam, { sides: 8 })
    for (const px of [x, x + width])
      for (const pz of [y, y + depth]) post(px, pz)
    const across = Math.round(width / 5)
    for (let i = 1; i < across; i += 1)
      post(x + (i / across) * width, y + depth)
    const down = Math.round(depth / 5)
    for (let i = 1; i < down; i += 1) post(x + width, y + (i / down) * depth)
  })
}

const skylight = (
  { m }: Tools,
  /** A place on the roof, so far along it and so far from its ridge */
  on: (along: number, out: number, lift: number) => Vec,
  along: number,
  f: number,
) => {
  const four = (wide: number, lift: number): readonly [Vec, Vec, Vec, Vec] => [
    on(along - wide, f * 0.64 + wide * 0.75, lift),
    on(along + wide, f * 0.64 + wide * 0.75, lift),
    on(along + wide, f * 0.64 - wide * 0.75, lift),
    on(along - wide, f * 0.64 - wide * 0.75, lift),
  ]
  m.patch(four(0.72, 0.05), HOME.oak)
  // Milky, so one sees that somebody is there, and no more.
  for (const [dx, dz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const [x, z] = [along + dx * 0.29, f * 0.64 + dz * 0.22]
    m.with({ glow: 0.75 }, () =>
      m.patch(
        [
          on(x - 0.25, z + 0.18, 0.08),
          on(x + 0.25, z + 0.18, 0.08),
          on(x + 0.25, z - 0.18, 0.08),
          on(x - 0.25, z - 0.18, 0.08),
        ],
        0xe8963e,
      ),
    )
  }
}

const roofOf = (tools: Tools, block: Block, number: number) => {
  const { m } = tools
  const { x, y, width, depth, walls, rises, ridge, hip = 0 } = block
  if (rises === 0) return
  const isAcross = ridge === "east"
  const seed = Math.round(x * 3 + y)
  const color = SHINGLES[number % SHINGLES.length]
  const [long, wide] = isAcross ? [width, depth] : [depth, width]
  const [l, r] = [-long / 2 - OVER, long / 2 + OVER]
  const f = wide / 2 + OVER
  const low = walls - (rises * OVER) / (wide / 2)
  const high = walls + rises
  const end = r - hip
  const at = (px: number, py: number, pz: number): Vec => [px, py, pz]
  /** On its near side, which is the southern or the eastern one, or on its far side. */
  const onSide =
    (side: 1 | -1) =>
    (along: number, out: number, lift = 0): Vec => {
      const px = side * (along - long / 2)
      return at(px, high - (out / f) * (high - low) + lift, side * out)
    }
  // All as if its ridge went east: the other kind is turned, with its right end to the north.
  const middle = { x: x + width / 2, z: y + depth / 2 }
  m.at({ ...middle, turn: isAcross ? 0 : 1 }, () => {
    m.with({ house: ROOF }, () => {
      m.with({ layer: "roof", gloss: 0.2, glow: WARMTH }, () => {
        m.patch(
          [at(l, low, f), at(r, low, f), at(end, high, 0), at(l, high, 0)],
          color,
        )
        m.patch(
          [at(r, low, -f), at(l, low, -f), at(l, high, 0), at(end, high, 0)],
          color,
        )
        if (hip) m.flap(at(r, low, f), at(r, low, -f), at(end, high, 0), color)
      })
      // It has been mended with what there was.
      m.with({ layer: "planks", glow: WARMTH * 0.6 }, () => {
        for (let i = 0; i < long / 7; i += 1) {
          const on = onSide(mess(seed + i + 40) > 0.4 ? 1 : -1)
          const along = 1.5 + mess(seed + i + 9) * (long - hip - 3)
          const out = f * (0.3 + mess(seed + i) * 0.5)
          for (const [one, own] of [0x7a6450, 0x94785a].entries()) {
            const by = out - one * 0.28
            m.patch(
              [
                on(along - 0.45, by + 0.12, 0.03),
                on(along + 0.45, by + 0.12, 0.03),
                on(along + 0.5, by - 0.12, 0.03),
                on(along - 0.4, by - 0.12, 0.03),
              ],
              own,
            )
          }
        }
      })
    })
    // Moss, which likes the shade under the firs: in patches of small cushions, low down
    m.with({ layer: "grass", glow: WARMTH * 0.3 }, () => {
      for (let i = 0; i < long * 0.55; i += 1) {
        const on = onSide(mess(seed + i * 3) > 0.45 ? 1 : -1)
        const along = 0.8 + mess(seed + i * 5 + 1) * (long - hip - 1.6)
        const out = f * (1 - mess(seed + i * 7 + 2) ** 2 * 0.6) - 0.3
        const many = 5 + Math.floor(mess(seed + i + 3) * 7)
        for (let j = 0; j < many; j += 1) {
          const own = seed + i * 13 + j * 3
          const size = 0.07 + mess(own) * 0.11
          m.ball(
            on(
              along + (mess(own + 1) - 0.5) * 1.1,
              Math.min(f - 0.1, out + (mess(own + 2) - 0.5) * 0.5),
            ),
            [size, size * 0.6, size],
            mixed(0x3c4a2a, 0x55602f, mess(own + 4)),
            6,
            3,
          )
        }
      }
    })
    for (const [along, side] of block.skylights ?? [])
      skylight(tools, onSide(side), side === 1 ? along : long - along, f)
    m.with({ gloss: 0.5 }, () => {
      for (const along of block.vents ?? []) {
        const [px, py, pz] = onSide(1)(along, f * 0.4)
        m.post([px, py - 0.1, pz], 0.09, 0.42, PAINT.steel)
        m.post([px, py + 0.34, pz], 0.16, 0.07, PAINT.steel)
      }
      for (const along of block.coolers ?? []) {
        const [px, py, pz] = onSide(1)(along, f * 0.45)
        m.box([px, py - 0.1, pz], [1, 0.52, 0.8], 0xa8a498)
        for (let i = 0; i < 4; i += 1)
          m.box([px, py + i * 0.09, pz + 0.41], [0.8, 0.03, 0.02], PAINT.dark)
      }
    })
    m.with({ layer: "plaster" }, () => {
      const gable = (ex: number, way: 1 | -1) =>
        m.flap(
          [ex, walls, (way * wide) / 2],
          [ex, walls, (-way * wide) / 2],
          [ex, high - 0.04, 0],
          HOME.plaster,
        )
      gable(-long / 2 + 0.05, -1)
      if (!hip) gable(long / 2 - 0.05, 1)
    })
    m.with({ layer: "planks", glow: WARMTH * 0.5 }, () => {
      m.box([(l + end) / 2, high - 0.06, 0], [end - l, 0.12, 0.2], HOME.ridge, {
        soft: 0.04,
      })
      for (const way of [1, -1])
        for (const [ex, top] of [
          [l, l],
          [r, end],
        ])
          m.rod(
            [
              [ex, low, way * f],
              [top, high + 0.02, 0],
            ],
            0.06,
            HOME.ridge,
            4,
          )
    })
    // Gutters along its edges, with a pipe down at a corner
    m.with({ gloss: 0.6 }, () => {
      for (const way of [1, -1])
        m.box(
          [0, low - 0.1, way * (f + 0.03)],
          [r - l, 0.12, 0.13],
          HOME.gutter,
        )
      if (hip) m.box([r + 0.03, low - 0.1, 0], [0.13, 0.12, 2 * f], HOME.gutter)
      m.post([l + OVER + 0.2, 0, wide / 2 + 0.08], 0.05, low, HOME.gutter)
    })
  })
}

/** Those of a part of the inn, or without one of what is there from the first. */
export const buildBlocks = (tools: Tools, part?: PartId) => {
  for (const block of blocksOf(part)) {
    tools.m.at({ y: block.from }, () => {
      wallsOf(tools, block)
      roofOf(tools, block, BLOCKS.indexOf(block))
    })
  }
  const { m } = tools
  for (const { x, z, top } of CHIMNEYS.filter((each) => each.part === part))
    m.with({ gloss: 0.2, glow: WARMTH * 0.4 }, () => {
      m.box([x, 1.8, z], [0.8, top - 1.92, 0.7], 0x4c4540, { soft: 0.02 })
      // Stones from the lake, as they came to hand
      for (let row = 0; row * 0.24 + 1.95 < top - 0.12; row += 1)
        for (let i = 0; i < 3; i += 1) {
          const own = mess(row * 7 + i + x)
          const by = (i - 1) * 0.26 + (row % 2) * 0.08 - 0.04
          const up = 1.95 + row * 0.24
          const color = [0x8f8a84, 0x77716e, 0xa39a8c][Math.floor(own * 3)]
          m.ball([x + by, up, z + 0.35], [0.14, 0.115, 0.07], color, 6, 4)
          m.ball([x + 0.4, up, z + by * 0.9], [0.07, 0.115, 0.13], color, 6, 4)
        }
      m.box([x, top - 0.12, z], [1, 0.12, 0.9], 0x6c6660)
    })
}

/** The front edge of a block's roof: how high that is. */
export const edgeOf = (block: Block) => {
  const { walls, rises, ridge, width, depth, from = 0 } = block
  return (
    from + walls - (rises * OVER) / ((ridge === "east" ? depth : width) / 2)
  )
}
export const EDGE = OVER
