import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { antenna, vents } from "./dinerRoof"
import { HOUSE_LOOKS } from "./looks"
import type { Mason, Vec } from "./mason"
import { blot, puddle, trail } from "./stains"

/*
 * The roof of the station: tar over tar over tar, with a tank for the water that the town never
 * laid on, a sheet over the worst of the holes, and moss that has had years for it.
 */

const { floors, roofColor } = HOUSE_LOOKS.gasStation
const TOP = floors[0]
/** How far in from the edge of the house its rim ends. */
const RIM = 0.3
const [TAR, RUST, IRON] = [0x14151b, 0x7c4426, 0x4a4e58]
const [ZINC, STAVE] = [0x8f98a6, 0x6e5440]
const [MOSS, NEEDLES] = [0x455c34, 0x8a6a48]

type At = (byX: number, byZ: number, up?: number) => Vec
type Spot = readonly [x: number, z: number]

const ring = (sides: number, make: (x: number, z: number, i: number) => Vec) =>
  Array.from({ length: sides + 1 }, (_, i): Vec => {
    const way = (i / sides) * Math.PI * 2
    return make(Math.sin(way), Math.cos(way), i)
  })

/** Where a bulb hangs from the tank, for whoever has to go up there at night. */
const BULB = { byX: 0.47, byZ: 0.6, up: 0.78 }
type Four<T> = readonly [T, T, T, T]

/**
 * Sheets of felt that were rolled out along it, each a bit over the next. The bulb lights them,
 * and what comes up over the rim from the pumps.
 */
const felt = (m: Mason, { x, y: z, width, depth }: Piece, at: At) => {
  const [l, n] = [x + RIM, z + RIM]
  const [wide, deep] = [width - 2 * RIM, depth - 2 * RIM]
  const [rows, columns, lines] = [7, 34, 2]
  const [bx, , bz] = at(BULB.byX, BULB.byZ)
  const litAt = (px: number, pz: number) => {
    const bulb = Math.exp(-Math.hypot(px - bx, (pz - bz) * 1.1) / 1.5)
    return { bulb, rim: Math.exp(-(z + depth - pz) / 0.9) * 0.6 }
  }
  for (let row = 0; row < rows; row += 1) {
    const joint = Math.round((0.25 + mess(row + 4) * 0.5) * columns)
    for (let i = 0; i < columns * lines; i += 1) {
      const [column, line] = [i % columns, Math.floor(i / columns)]
      const isFirst = column < joint
      const own = mess(row * 5 + (isFirst ? 0 : 7))
      const color = mixed(roofColor, own > 0.5 ? 0x34363e : 0x6a645a, own)
      const spot = (byX: number, byZ: number) =>
        [
          l + ((column + byX) / columns) * wide,
          n + ((row + (line + byZ) / lines) / rows) * deep,
        ] as const
      const four = [spot(0, 1), spot(1, 1), spot(1, 0), spot(0, 0)] as const
      const lit = four.map(([px, pz]) => {
        const { bulb, rim } = litAt(px, pz)
        const hue = mixed(0xffc078, 0xb8d0e8, rim / (bulb + rim + 0.001))
        const all = Math.min(1, bulb + rim)
        return { glow: all * 0.1, color: mixed(color, hue, all * 0.45) }
      })
      m.with({ layer: "gravel" }, () =>
        m.patch(
          four.map(([px, pz]): Vec => [
            px,
            TOP + 0.02 + (isFirst ? 0.004 : 0),
            pz,
          ]) as unknown as Four<Vec>,
          lit.map((each) => each.color) as unknown as Four<number>,
          undefined,
          undefined,
          lit.map(({ glow }) => glow) as unknown as Four<number>,
        ),
      )
    }
    const wavy = (along: boolean, to: number, from: number, until: number) =>
      trail(
        m,
        Array.from({ length: 9 }, (_, i): Vec => {
          const by = from + ((until - from) * i) / 8
          const off = to + (mess(row * 9 + i) - 0.5) * 0.08
          return along ? [by, TOP + 0.03, off] : [off, TOP + 0.03, by]
        }),
        ...([0.2, TAR, { gloss: 0.15, ends: 0.3 }] as const),
      )
    const z0 = n + (row / rows) * deep
    if (row > 0) wavy(true, z0, l + 0.1, l + wide - 0.1)
    wavy(false, l + (joint / columns) * wide, z0, z0 + deep / rows)
  }
  // The bulb in its cage, on a cable from the tank
  m.with({ gloss: 0.6 }, () => {
    m.rod(
      [
        [bx, TOP + BULB.up + 0.35, bz - 0.55],
        [bx, TOP + BULB.up + 0.3, bz - 0.1],
        [bx, TOP + BULB.up + 0.1, bz],
      ],
      ...([0.018, IRON, 5] as const),
    )
    m.lathe(
      [bx, TOP + BULB.up + 0.06, bz],
      [
        [0.15, 0],
        [0.04, 0.09],
      ],
      ...([0x3f5a4c, 10] as const),
    )
  })
  m.with({ glow: 2 }, () =>
    m.ball([bx, TOP + BULB.up, bz], [0.05, 0.065, 0.05], 0xffd49a, 7, 5),
  )
}

/** Where it leaked, somebody went up with a bucket of tar, and then again. */
const tarred = (m: Mason, at: At) => {
  for (const [byX, byZ, wide, deep] of [
    [0.09, 0.62, 1, 0.8],
    [0.33, 0.24, 1.3, 0.7],
    [0.62, 0.83, 1.4, 0.6],
    [0.91, 0.42, 0.8, 1.1],
  ]) {
    const [x, , z] = at(byX, byZ)
    blot(m, [x, TOP + 0.036, z], [wide, deep], TAR, {
      ...{ seed: byX * 30, whole: 0.8, worn: [0, 0.9], gloss: 0.3, sides: 11 },
    })
  }
  for (const [byX, byZ, wide, deep] of [
    [0.2, 0.86, 1.4, 0.5],
    [0.74, 0.2, 1.2, 0.65],
    [0.47, 0.88, 0.7, 0.35],
  ]) {
    const [x, , z] = at(byX, byZ)
    blot(m, [x, TOP + 0.038, z], [wide * 1.3, deep * 1.4], 0x6a6050, {
      ...{ seed: byX * 20, whole: 0.6, worn: [0.35, 1] },
    })
    puddle(m, [x, TOP + 0.043, z], [wide, deep], { seed: byX * 20 })
  }
}

/** Staves with iron hoops, on legs that somebody has braced twice since. */
const tank = (m: Mason, [x, , z]: Vec) => {
  const [low, high, wide] = [0.95, 1.3, 0.92]
  blot(m, [x + 0.2, TOP + 0.04, z + 0.5], [1.5, 1.4], 0x241c18, {
    ...{ seed: 3, whole: 0.4, worn: [0.2, 1], gloss: 0.2 },
  })
  m.at({ x, y: TOP, z, turn: 0.18 }, () => {
    m.with({ layer: "planks" }, () => {
      for (const [lx, lz] of [
        [-0.6, -0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [0.6, 0.6],
      ]) {
        m.box([lx, 0, lz], [0.14, low, 0.14], 0x5a4636, { soft: 0.015 })
        m.box([lx, 0, lz], [0.3, 0.07, 0.3], 0x4a4a50, { soft: 0.01 })
      }
      for (const side of [-0.6, 0.6]) {
        const braces = [
          [
            [-0.6, 0.14, side],
            [0.6, low - 0.1, side],
          ],
          [
            [side, low - 0.1, -0.6],
            [side, 0.14, 0.6],
          ],
        ] as const
        for (const brace of braces) m.rod(brace, 0.035, 0x5a4636, 4)
      }
      for (let i = 0; i < 6; i += 1)
        m.box([0, low - 0.02, -0.75 + i * 0.3], [1.9, 0.08, 0.24], 0x64503e, {
          soft: 0.015,
        })
      m.lathe(
        [0, low + 0.06, 0],
        [
          [wide, 0],
          [wide * 0.95, high],
        ],
        (_, side) => mixed(STAVE, 0x3e3028, mess(side + 3) * 0.75),
        ...([26, true] as const),
      )
      // Its lid of shingles, one of them gone
      m.lathe(
        [0, low + 0.04 + high, 0],
        [
          [wide * 1.1, 0],
          [wide * 0.62, 0.24],
          [0, 0.52],
        ],
        (row, side) =>
          mess(side + row * 20) > 0.93
            ? 0x1c1a1c
            : mixed(0x5a4c44, 0x3c4a3a, mess(side * 3 + row)),
        ...([18, true] as const),
      )
    })
    m.with({ gloss: 0.5 }, () => {
      for (const up of [0.12, 0.5, 0.88, 1.2])
        m.lathe(
          [0, low + 0.06 + up, 0],
          [
            [wide * (1.012 - up * 0.038), 0],
            [wide * (1.012 - up * 0.038), 0.05],
          ],
          ...([mixed(IRON, RUST, 0.5), 26] as const),
        )
      m.rod(
        [
          [0.3, low, 0.3],
          [0.3, 0.1, 0.3],
          [0.32, 0.06, 0.5],
          [1.5, 0.06, 0.62],
        ],
        ...([0.05, ZINC, 7] as const),
      )
      m.ball(
        [0, low + high + 0.6, 0],
        ...([[0.06, 0.07, 0.06], ZINC, 7, 5] as const),
      )
    })
    // Green where it has always dripped
    for (const way of [0.35, 0.8, 1.25]) {
      const [s, c] = [Math.sin(way), Math.cos(way)]
      const [r, h] = [wide * 1.02, 0.4 + mess(way * 9) * 0.6]
      const on = (by: number, up: number): Vec => [
        s * r + c * by,
        low + 0.08 + up,
        c * r - s * by,
      ]
      m.with({ layer: "worn", gloss: 0 }, () =>
        m.patch(
          [on(-0.12, 0), on(0.12, 0), on(0.1, h), on(-0.1, h)],
          ...([way > 1 ? RUST : MOSS, undefined, undefined] as const),
          [0.3, 0.45, 1, 1],
        ),
      )
    }
  })
}

const TARP = 0x3d6a86
/** A sheet over the worst of it, and all the tyres that were at hand to keep it there. */
const sheet = (m: Mason, [x, , z]: Vec) =>
  m.at({ x, y: TOP, z, turn: 0.12 }, () => {
    const [many, rows] = [7, 5]
    const at = (i: number, row: number): Vec => {
      const own = i * 7 + row * 3
      const isEdge = i === 0 || row === 0 || i === many || row === rows
      return [
        (i / many - 0.5) * 3 + (mess(own) - 0.5) * 0.12,
        isEdge ? 0.05 : 0.07 + mess(own + 2) * 0.13,
        (row / rows - 0.5) * 2 + (mess(own + 5) - 0.5) * 0.12,
      ]
    }
    m.with({ gloss: 0.45 }, () => {
      for (let i = 0; i < many; i += 1)
        for (let row = 0; row < rows; row += 1)
          m.patch(
            [at(i, row + 1), at(i + 1, row + 1), at(i + 1, row), at(i, row)],
            mixed(TARP, 0x28465c, mess(i * 3 + row) * 0.6),
          )
    })
    for (const [tx, tz, r] of [
      [-1.2, -0.7, 0.3],
      [1.15, 0.72, 0.33],
      [-1.1, 0.75, 0.28],
      [1.2, -0.65, 0.3],
      [0.1, 0.1, 0.36],
    ])
      tyre(m, [tx, 0.13, tz], r, tx * 9)
  })

/** One that lies there, with rain in it */
export const tyre = (m: Mason, [x, y, z]: Vec, r: number, seed = 0) => {
  const color = mixed(0x1d1d22, 0x34343a, mess(seed))
  m.lathe(
    [x, y, z],
    [
      [r * 0.86, 0],
      [r, 0.05],
      [r, 0.13],
      [r * 0.86, 0.18],
      [r * 0.62, 0.17],
      [r * 0.56, 0.08],
    ],
    ...([color, 16] as const),
  )
  m.with({ gloss: 0.85 }, () =>
    m.post([x, y, z], r * 0.58, 0.07, 0x10141c, { sides: 12 }),
  )
  // Its tread
  for (let i = 0; i < 16; i += 1) {
    const way = ((i + 0.5) / 16) * Math.PI * 2
    m.at({ x, y: y + 0.045, z, turn: (way / Math.PI) * 2 }, () =>
      m.box([0, 0, r], [0.03, 0.09, 0.012], 0x0e0e12, { soft: 0 }),
    )
  }
}

/** What takes the fumes out of the garage. Its fan has stopped halfway. */
const fan = (m: Mason, [x, , z]: Vec) =>
  m.at({ x, y: TOP, z }, () => {
    blot(m, [0.2, 0.036, 0.6], [1.3, 1.5], 0x101014, {
      ...{ seed: 8, whole: 0.35, worn: [0.15, 1], gloss: 0.25 },
    })
    m.with({ gloss: 0.5 }, () => {
      m.box([0, 0, 0], [1.3, 0.62, 1.1], 0x767e8a, { soft: 0.03 })
      m.box([0, 0.62, 0], [1.38, 0.05, 1.18], 0x626a76, { soft: 0.015 })
      m.lathe(
        [0, 0.66, 0],
        [
          [0.5, 0],
          [0.5, 0.14],
          [0.44, 0.14],
          [0.44, 0.02],
        ],
        ...([0x868e9a, 18] as const),
      )
      m.post([0, 0.66, 0], 0.44, 0.015, 0x0c0c10, { sides: 16 })
      for (let i = 0; i < 4; i += 1)
        m.at({ y: 0.72, turn: i + 0.3 }, () =>
          m.patch(
            [
              [-0.1, 0.03, 0.4],
              [0.12, -0.02, 0.4],
              [0.05, 0, 0.06],
              [-0.04, 0.02, 0.06],
            ],
            0x4e545e,
          ),
        )
      m.post([0, 0.68, 0], 0.08, 0.1, IRON, { sides: 9 })
      for (const far of [0.18, 0.32])
        m.rod(
          ring(14, (s, c) => [s * far, 0.8, c * far]),
          ...([0.01, IRON, 4] as const),
        )
      for (const turn of [0, 1])
        m.at({ turn }, () =>
          m.box([0, 0.795, 0], [0.96, 0.012, 0.02], IRON, { soft: 0 }),
        )
    })
    for (let i = 0; i < 6; i += 1) {
      const y = 0.1 + i * 0.075
      m.box([0, y, 0.555], [1, 0.03, 0.012], 0x2a2c34, { soft: 0 })
      m.box([0.655, y, 0], [0.012, 0.03, 0.8], 0x2a2c34, { soft: 0 })
    }
    for (const by of [-0.45, 0.2])
      m.with({ layer: "worn", gloss: 0 }, () =>
        m.patch(
          [
            [by, 0.02, 0.566],
            [by + 0.3, 0.02, 0.566],
            [by + 0.25, 0.5, 0.566],
            [by + 0.05, 0.5, 0.566],
          ],
          ...([RUST, undefined, undefined, [0.2, 0.4, 1, 1]] as const),
        ),
      )
    // Its cable, over the roof and in through a hole
    m.rod(
      [
        [-0.65, 0.2, 0.2],
        [-0.9, 0.05, 0.3],
        [-1.4, 0.05, 0.1],
        [-1.9, 0.05, 0.45],
      ],
      ...([0.022, 0x18181c, 5] as const),
    )
  })

const pillow = (m: Mason, [x, z]: Spot, size: number, seed: number) => {
  blot(m, [x, TOP + 0.045, z], [size * 1.5, size * 1.3], MOSS, {
    ...{ seed, whole: 0.4, worn: [0.05, 1] },
  })
  for (let i = 0; i < 4; i += 1) {
    const way = mess(seed + i) * 7
    const far = size * 0.6 * mess(seed + i + 5)
    const own = size * (0.22 + mess(seed + i + 9) * 0.2)
    m.ball(
      [x + Math.sin(way) * far, TOP + 0.04, z + Math.cos(way) * far],
      [own, own * 0.4, own * 0.85],
      mixed(MOSS, 0x6a7c46, mess(seed + i + 11)),
      ...([8, 5] as const),
    )
  }
}

/** What grows there, what falls there, and what was thrown up there. */
const left = (m: Mason, at: At) => {
  for (let i = 0; i < 17; i += 1) {
    const isBack = i % 3 !== 0
    const [x, , z] = at(
      isBack ? 0.03 + mess(i) * 0.94 : 0.02 + mess(i) * 0.05,
      isBack ? 0.03 + mess(i + 30) ** 2 * 0.3 : 0.08 + mess(i + 30) * 0.8,
    )
    pillow(m, [x, z], 0.22 + mess(i + 60) * 0.25, i * 7)
  }
  for (const [byX, byZ, wide, deep] of [
    [0.2, 0.03, 2.4, 0.3],
    [0.62, 0.03, 2.8, 0.34],
    [0.02, 0.5, 0.3, 2],
    [0.98, 0.6, 0.2, 1.8],
    [0.4, 0.985, 2.6, 0.18],
    [0.85, 0.985, 1.4, 0.16],
  ]) {
    const [x, , z] = at(byX, byZ)
    blot(m, [x, TOP + 0.056, z], [wide, deep], NEEDLES, {
      ...{ seed: byX * 50 + byZ, whole: 0.45, worn: [0.15, 1], sides: 12 },
    })
  }
  for (let i = 0; i < 170; i += 1) {
    const isBack = i % 2 === 0
    const [x, , z] = at(mess(i + 5), isBack ? mess(i + 60) ** 2 : mess(i + 60))
    m.lying(
      [x, TOP + 0.062, z],
      [0.16 + mess(i + 9) * 0.14, 0.026],
      mixed(0x7a5a3a, 0x3f5a3c, mess(i + 20)),
      mess(i + 30) * 4,
    )
  }
  for (let i = 0; i < 9; i += 1) {
    const [x, , z] = at(mess(i + 140), mess(i + 155) ** 1.4)
    m.ball([x, TOP + 0.06, z], [0.06, 0.05, 0.085], 0x7a5434, 6, 4)
  }
  const [bx, , bz] = at(0.79, 0.8)
  tyre(m, [bx, TOP + 0.03, bz], 0.34, 5)
  const [cx, , cz] = at(0.06, 0.88)
  m.with({ gloss: 1 }, () =>
    m.lathe(
      [cx, TOP + 0.04, cz],
      [
        [0.2, 0],
        [0.16, 0.04],
        [0.08, 0.03],
        [0, 0.06],
      ],
      ...([0xc4ccd8, 14] as const),
    ),
  )
  // A ladder that nobody took down again
  const [lx, , lz] = at(0.55, 0.62)
  m.at({ x: lx, y: TOP + 0.05, z: lz, turn: 0.9 }, () =>
    m.with({ layer: "planks" }, () => {
      for (const side of [-0.17, 0.17])
        m.box([side, 0, 0], [0.05, 0.06, 2.3], 0x9a7a52, { soft: 0.01 })
      for (let i = 0; i < 8; i += 1)
        m.box([0, 0.015, -1 + i * 0.285], [0.32, 0.03, 0.04], 0x8a6a46, {
          soft: 0,
        })
    }),
  )
  // Beside it a bucket of tar, set hard with its brush
  const [tx, , tz] = at(0.64, 0.7)
  m.lathe(
    [tx, TOP + 0.03, tz],
    [
      [0.12, 0],
      [0.15, 0.24],
      [0.12, 0.24],
      [0.11, 0.19],
      [0, 0.19],
    ],
    (row) => (row > 1 ? TAR : 0x6a6e78),
    11,
  )
  m.rod(
    [
      [tx, TOP + 0.2, tz],
      [tx + 0.16, TOP + 0.52, tz - 0.08],
    ],
    ...([0.018, PAINT.pale, 5] as const),
  )
}

/** All of it is of the house's `part`, to go away with the roof. */
export const layOnStation = (
  { m }: Pick<Tools, "m">,
  station: Piece,
  part: number,
) =>
  m.with({ house: part }, () => {
    const { x, y: z, width, depth } = station
    const at: At = (byX, byZ, up = 0) => [
      x + RIM + byX * (width - 2 * RIM),
      TOP + up,
      z + RIM + byZ * (depth - 2 * RIM),
    ]
    felt(m, station, at)
    tarred(m, at)
    vents(m, at)
    antenna(m, at(0.09, 0.3))
    tank(m, at(0.43, 0.42))
    fan(m, at(0.84, 0.3))
    sheet(m, at(0.2, 0.55))
    left(m, at)
  })
