import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { HOUSE_LOOKS } from "./looks"
import type { Mason, Vec } from "./mason"
import { NEON } from "./roadsideThings"
import { blot, trail } from "./stains"

/*
 * The roof of the diner, which the camera sees more of than of any of its walls: felt in strips
 * with tar between them, what the kitchen needs, what the rain and the firs leave, and where the
 * cook sits when it is quiet.
 */

const { floors, roofColor } = HOUSE_LOOKS.diner
const TOP = floors[0]
/** How far in from the edge of the house its rim ends. */
const RIM = 0.3
const [TAR, WATER, RUST] = [0x181a24, 0x1a2338, 0x6e4632]
const [ZINC, SHADE, SOOT] = [0x9aa3b4, 0x5e6676, 0x20202a]
const [NEEDLES, WARM] = [0x8a6a48, 0xffc98a]
const SKYLIGHTS = [
  [0.3, 0.62],
  [0.62, 0.62],
] as const
const [LONG, WIDE] = [1.7, 1]

type At = (byX: number, byZ: number, up?: number) => Vec

/** Strips of felt, lit by the neon at the edge and by what comes up out of the skylights. */
const felt = (m: Mason, { x, y: z, width, depth }: Piece, at: At) => {
  const [l, r, n, f] = [x + RIM, x + width - RIM, z + RIM, z + depth - RIM]
  const lightAt = (px: number, pz: number) => {
    const neon =
      Math.exp(-(f - pz) / 0.75) * (px < r - 0.1 ? 1 : 0.8) +
      Math.exp(-(r - px) / 0.75) * 0.8
    const warm = SKYLIGHTS.reduce((sum, [byX, byZ]) => {
      const [sx, , sz] = at(byX, byZ)
      const away = Math.hypot(
        Math.max(0, Math.abs(px - sx) - LONG / 2),
        Math.max(0, Math.abs(pz - sz) - WIDE / 2),
      )
      return sum + Math.exp(-away / 0.6)
    }, 0)
    return { neon, warm }
  }
  const strips = 9
  const [rows, columns] = [22, 2]
  const wide = (r - l) / strips
  for (let strip = 0; strip < strips; strip += 1) {
    const own = mixed(roofColor, 0x2c3040, mess(strip + 3) * 0.7)
    for (let i = 0; i < rows * columns; i += 1) {
      const [column, row] = [i % columns, Math.floor(i / columns)]
      const spot = (byX: number, byZ: number) =>
        [
          l + (strip + (column + byX) / columns) * wide,
          n + ((row + byZ) / rows) * (f - n),
        ] as const
      const four = [spot(0, 1), spot(1, 1), spot(1, 0), spot(0, 0)] as const
      const lit = four.map(([px, pz]) => {
        const { neon, warm } = lightAt(px, pz)
        const all = neon + warm
        const hue = mixed(NEON.pink, WARM, all > 0 ? warm / all : 0)
        const share = Math.min(1, all)
        return { glow: share * 0.085, color: mixed(own, hue, share * 0.5) }
      })
      type Four<T> = readonly [T, T, T, T]
      m.with({ layer: "gravel" }, () =>
        m.patch(
          four.map(([px, pz]): Vec => [
            px,
            TOP + 0.02,
            pz,
          ]) as unknown as Four<Vec>,
          lit.map(({ color }) => color) as unknown as Four<number>,
          undefined,
          undefined,
          lit.map(({ glow }) => glow) as unknown as Four<number>,
        ),
      )
    }
  }
  // Tar was poured between them by hand, and again where it leaked.
  for (let strip = 1; strip < strips; strip += 1) {
    const cx = l + strip * wide
    const wavy = Array.from({ length: 9 }, (_, i): Vec => [
      cx + (mess(strip * 9 + i) - 0.5) * 0.09,
      TOP + 0.03,
      n + 0.05 + (i / 8) * (f - n - 0.1),
    ])
    trail(m, wavy, 0.2 + mess(strip) * 0.1, TAR, { gloss: 0.12 })
  }
}

/** Newer felt over old holes, with tar round it. */
const patches = (m: Mason, at: At) => {
  for (const [byX, byZ, w, d, turn] of [
    [0.13, 0.42, 1.5, 1, 0.06],
    [0.47, 0.86, 1.1, 1.3, -0.05],
    [0.84, 0.7, 1.7, 0.9, 0.03],
    [0.55, 0.34, 0.9, 0.9, 0.1],
  ] as const) {
    const [cx, , cz] = at(byX, byZ)
    m.at({ x: cx, y: TOP, z: cz, turn }, () => {
      const [a, b] = [w / 2, d / 2]
      m.with({ layer: "gravel" }, () =>
        m.lying([0, 0.034, 0], [w, d], mixed(roofColor, 0x252a3a, 0.55)),
      )
      const y = 0.04
      for (const [from, to] of [
        [
          [-a, y, -b],
          [a, y, -b],
        ],
        [
          [-a, y, b],
          [a, y, b],
        ],
        [
          [-a, y, -b],
          [-a, y, b],
        ],
        [
          [a, y, -b],
          [a, y, b],
        ],
      ] as const)
        trail(m, [from, to], 0.17, TAR, { gloss: 0.12, ends: 0.3 })
    })
  }
}

/** Where rain stands, and the rings of dirt that it leaves as it dries. */
const water = (m: Mason, at: At) => {
  for (const [byX, byZ, wide, deep] of [
    [0.17, 0.87, 1.5, 0.8],
    [0.68, 0.9, 1.9, 0.62],
    [0.92, 0.44, 0.7, 1.3],
    [0.42, 0.44, 1, 0.6],
    [0.08, 0.64, 0.6, 0.9],
  ] as const) {
    const seed = byX * 70
    const more = { seed, whole: 0.72, sides: 16 }
    const [cx, , cz] = at(byX, byZ)
    blot(m, [cx, TOP + 0.044, cz], [wide * 1.22, deep * 1.25], 0x6a6c74, {
      ...{ ...more, worn: [0.35, 1] },
    })
    blot(m, [cx, TOP + 0.05, cz], [wide, deep], WATER, {
      ...{ ...more, whole: 0.88, gloss: 0.94 },
    })
  }
}

/** What draws the smoke out of the kitchen, and all the fat that went with it. */
const exhaust = (m: Mason, [x, , z]: Vec) => {
  blot(m, [x + 0.25, TOP + 0.036, z + 0.7], [1.5, 1.7], 0x17141a, {
    ...{ seed: 5, gloss: 0.2, whole: 0.35, worn: [0.1, 1] },
  })
  for (const by of [-0.3, 0.05, 0.38])
    trail(
      m,
      [
        [x + by, TOP + 0.043, z + 0.5],
        [x + by * 1.2, TOP + 0.043, z + 1.4],
        [x + by * 1.5 + 0.1, TOP + 0.043, z + 2 + mess(by * 9) * 0.8],
      ],
      ...([0.2, 0x120f16, { gloss: 0.28 }] as const),
    )
  m.box([x, TOP, z], [1.15, 0.34, 1.15], SHADE, { soft: 0.03 })
  m.with({ gloss: 1 }, () => {
    m.lathe(
      [x, TOP + 0.3, z],
      [
        [0.4, 0],
        [0.4, 0.3],
        [0.66, 0.34],
        [0.72, 0.46],
        [0.62, 0.66],
        [0.34, 0.82],
        [0, 0.86],
      ],
      (row) => (row === 1 ? SOOT : row === 0 ? SHADE : ZINC),
      16,
    )
    m.post([x, TOP + 1.13, z], 0.09, 0.08, SHADE, { sides: 8 })
  })
  // Clips about its hood, and fat that ran down it
  for (let i = 0; i < 6; i += 1) {
    const way = (i / 6) * Math.PI * 2 + 0.3
    m.box(
      [x + Math.sin(way) * 0.68, TOP + 0.66, z + Math.cos(way) * 0.68],
      ...([[0.07, 0.12, 0.07], SHADE, { soft: 0 }] as const),
    )
  }
  for (const by of [-0.35, -0.1, 0.22])
    m.box(
      [x + by, TOP + 0.05, z + 0.58],
      [0.08, 0.2 + mess(by) * 0.08, 0.01],
      SOOT,
      { soft: 0 },
    )
}

/** What keeps it cool inside. It drips. */
const cooler = (m: Mason, [x, , z]: Vec) => {
  for (const by of [-0.45, 0.45])
    m.with({ layer: "planks" }, () =>
      m.box([x, TOP, z + by], [2.1, 0.12, 0.14], 0x6a5440, { soft: 0.01 }),
    )
  m.with({ gloss: 0.5 }, () =>
    m.box([x, TOP + 0.12, z], [1.9, 0.86, 1.25], 0x8f98a6, { soft: 0.05 }),
  )
  // Slats to the south, a panel with screws to the east
  for (let i = 0; i < 8; i += 1)
    m.box(
      [x - 0.25, TOP + 0.24 + i * 0.08, z + 0.63],
      ...([[1.2, 0.035, 0.02], SOOT, { soft: 0 }] as const),
    )
  m.box([x + 0.68, TOP + 0.28, z + 0.63], [0.34, 0.5, 0.02], 0xa9b1bd, {
    soft: 0.008,
  })
  m.box([x + 0.955, TOP + 0.3, z - 0.1], [0.02, 0.5, 0.8], 0x7d8694, {
    soft: 0.008,
  })
  for (const [by, up] of [
    [-0.44, 0.34],
    [0.24, 0.34],
    [-0.44, 0.74],
    [0.24, 0.74],
  ])
    m.box([x + 0.97, TOP + up, z + by], [0.015, 0.03, 0.03], SOOT, { soft: 0 })
  // The fan, under a cage
  const [cx, cy, cz] = [x - 0.36, TOP + 0.985, z]
  m.lathe(
    [cx, cy, cz],
    [
      [0.5, 0],
      [0.5, 0.07],
      [0.44, 0.07],
      [0.42, 0.006],
      [0, 0.006],
    ],
    (row) => (row === 3 ? SOOT : row === 2 ? SHADE : ZINC),
    18,
  )
  for (let i = 0; i < 4; i += 1)
    m.at({ x: cx, y: cy + 0.03, z: cz, turn: i + 0.35 }, () =>
      m.patch(
        [
          [-0.05, 0, 0.08],
          [0.1, 0.02, 0.08],
          [0.16, 0.02, 0.38],
          [-0.12, 0, 0.36],
        ].reverse() as unknown as readonly [Vec, Vec, Vec, Vec],
        0x5a6272,
      ),
    )
  m.with({ gloss: 1 }, () => {
    for (const far of [0.16, 0.3, 0.43])
      m.rod(
        Array.from({ length: 15 }, (_, i): Vec => {
          const way = (i / 14) * Math.PI * 2
          return [cx + Math.sin(way) * far, cy + 0.09, cz + Math.cos(way) * far]
        }),
        ...([0.011, ZINC, 3] as const),
      )
  })
  // Its pipe, wrapped in rags, and rust where it drips
  m.rod(
    [
      [x + 0.95, TOP + 0.3, z + 0.4],
      [x + 1.2, TOP + 0.28, z + 0.45],
      [x + 1.25, TOP + 0.07, z + 0.7],
      [x + 1.2, TOP + 0.07, z + 1.8],
    ],
    ...([0.05, 0x3a3c46, 6] as const),
  )
  trail(
    m,
    [
      [x + 0.6, TOP + 0.036, z + 0.6],
      [x + 0.75, TOP + 0.036, z + 1.4],
      [x + 0.5, TOP + 0.036, z + 2.3],
    ],
    ...([0.5, RUST, { worn: 0.3 }] as const),
  )
  m.box([x + 0.55, TOP + 0.14, z + 0.631], [0.1, 0.12, 0.01], RUST, { soft: 0 })
}

/** Milky glass with ribs, over the counter. One sees that it is light below, and no more. */
const skylight = (m: Mason, [x, , z]: Vec, seed: number) => {
  m.box([x, TOP, z], [LONG + 0.16, 0.22, WIDE + 0.16], SHADE, { soft: 0.02 })
  const ridge = TOP + 0.44
  const glow = (dark: number) => ({ glow: dark, channel: "steady" }) as const
  const pane = (from: number, to: number, side: 1 | -1) => {
    const [a, b] = [x + from, x + to]
    const [low, foot] = [TOP + 0.23, z + (side * WIDE) / 2]
    m.patch(
      side > 0
        ? [
            [a, low, foot],
            [b, low, foot],
            [b, ridge, z],
            [a, ridge, z],
          ]
        : [
            [b, low, foot],
            [a, low, foot],
            [a, ridge, z],
            [b, ridge, z],
          ],
      mixed(0xffcf98, 0xb98a5a, mess(seed + from * 7 + side) * 0.7),
    )
  }
  m.with(glow(0.62), () => {
    for (let i = 0; i < 4; i += 1)
      for (const side of [1, -1] as const)
        pane((i / 4 - 0.5) * LONG, ((i + 1) / 4 - 0.5) * LONG, side)
  })
  m.with({ gloss: 1 }, () => {
    for (let i = 0; i <= 4; i += 1) {
      const px = x + (i / 4 - 0.5) * LONG
      m.rod(
        [
          [px, TOP + 0.23, z + WIDE / 2],
          [px, ridge + 0.01, z],
          [px, TOP + 0.23, z - WIDE / 2],
        ],
        ...([0.026, ZINC, 5] as const),
      )
    }
    m.rod(
      [
        [x - LONG / 2, ridge + 0.01, z],
        [x + LONG / 2, ridge + 0.01, z],
      ],
      ...([0.034, ZINC, 5] as const),
    )
  })
  m.with({ glow: 0.4 }, () => {
    for (const side of [1, -1]) {
      const px = x + (side * LONG) / 2
      const [a, b]: [Vec, Vec] = [
        [px, TOP + 0.23, z + (side * WIDE) / 2],
        [px, TOP + 0.23, z - (side * WIDE) / 2],
      ]
      m.flap(a, b, [px, ridge, z], 0xe0a870)
    }
  })
  // Needles lie on its lee side.
  for (let i = 0; i < 9; i += 1)
    m.at(
      {
        x: x + (mess(seed + i) - 0.5) * LONG * 0.9,
        y: TOP + 0.3 + mess(seed + i + 40) * 0.08,
        z: z + 0.3 - mess(seed + i + 40) * 0.17,
        turn: mess(seed + i + 9) * 0.7,
      },
      () => m.box([0, 0, 0], [0.17, 0.012, 0.025], NEEDLES, { soft: 0 }),
    )
}

/** The way up: shut, with a brick on it and a ladder that somebody left out. */
const hatch = (m: Mason, [x, , z]: Vec) => {
  blot(m, [x + 0.1, TOP + 0.036, z + 1], [1, 0.8], 0x6c7080, {
    ...{ seed: 31, worn: [0.4, 1] },
  })
  m.box([x, TOP, z], [1.05, 0.3, 1.05], SHADE, { soft: 0.02 })
  m.with({ gloss: 0.6 }, () =>
    m.box([x, TOP + 0.3, z], [1.18, 0.08, 1.18], 0x77808f, { soft: 0.03 }),
  )
  for (const by of [-0.3, 0.3])
    m.box([x + by, TOP + 0.27, z - 0.58], [0.16, 0.1, 0.05], SOOT, { soft: 0 })
  m.with({ gloss: 1 }, () =>
    m.rod(
      [
        [x - 0.14, TOP + 0.38, z + 0.4],
        [x - 0.12, TOP + 0.45, z + 0.4],
        [x + 0.12, TOP + 0.45, z + 0.4],
        [x + 0.14, TOP + 0.38, z + 0.4],
      ],
      ...([0.02, ZINC, 5] as const),
    ),
  )
  m.with({ layer: "brick" }, () =>
    m.at({ x: x + 0.25, z: z - 0.15, turn: 0.3 }, () =>
      m.box([0, TOP + 0.38, 0], [0.3, 0.12, 0.15], 0xa4553f, { soft: 0.015 }),
    ),
  )
  // The ladder lies beside it.
  m.at({ x: x + 0.98, z: z + 0.5, turn: 0.08 }, () => {
    for (const side of [-0.17, 0.17])
      m.box([side, TOP + 0.03, 0], [0.05, 0.07, 2.5], 0xa88a50, { soft: 0.01 })
    for (let i = 0; i < 8; i += 1)
      m.box(
        [0, TOP + 0.05, -1.1 + i * 0.31],
        ...([[0.32, 0.035, 0.045], 0x8e7444, { soft: 0 }] as const),
      )
  })
}

/** Pipes from the drains below, with collars of lead. */
const vents = (m: Mason, at: At) => {
  for (const [byX, byZ, high, isBent] of [
    [0.08, 0.1, 0.6, true],
    [0.4, 0.07, 0.5, false],
    [0.75, 0.3, 0.55, true],
    [0.95, 0.12, 0.45, false],
  ] as const) {
    const [x, , z] = at(byX, byZ)
    blot(m, [x + 0.05, TOP + 0.035, z + 0.15], [0.42, 0.45], TAR, {
      ...{ seed: byX * 40, gloss: 0.12, whole: 0.6 },
    })
    m.lathe(
      [x, TOP + 0.03, z],
      [
        [0.2, 0],
        [0.09, 0.1],
      ],
      ...([SHADE, 9] as const),
    )
    if (isBent)
      m.with({ gloss: 0.7 }, () =>
        m.rod(
          [
            [x, TOP, z],
            [x, TOP + high * 0.8, z],
            [x + 0.05, TOP + high, z + 0.05],
            [x + 0.16, TOP + high, z + 0.16],
            [x + 0.22, TOP + high * 0.76, z + 0.22],
          ],
          ...([0.075, ZINC, 8] as const),
        ),
      )
    else {
      m.post([x, TOP, z], 0.08, high, ZINC, { sides: 8 })
      m.lathe(
        [x, TOP + high + 0.05, z],
        [
          [0.17, 0],
          [0, 0.12],
        ],
        ...([SHADE, 9] as const),
      )
    }
  }
}

/** What brings in one channel, on a good night. */
const antenna = (m: Mason, [x, , z]: Vec) => {
  const tall = 1.9
  m.with({ gloss: 0.8 }, () => {
    m.box([x, TOP, z], [0.34, 0.06, 0.34], SHADE)
    m.rod(
      [
        [x, TOP, z],
        [x + 0.08, TOP + tall, z],
      ],
      0.025,
      ZINC,
      5,
    )
    for (const [up, long] of [
      [0.98, 0.52],
      [0.9, 0.44],
      [0.82, 0.56],
      [0.72, 0.62],
    ] as const)
      m.rod(
        [
          [x + 0.07 - long, TOP + tall * up, z + long * 0.25],
          [x + 0.07 + long, TOP + tall * up + 0.03, z - long * 0.25],
        ],
        ...([0.014, ZINC, 4] as const),
      )
  })
  for (const [dx, dz] of [
    [-0.8, 0.5],
    [0.8, 0.6],
    [0.1, -0.9],
  ])
    m.rod(
      [
        [x + 0.05, TOP + tall * 0.62, z],
        [x + dx, TOP + 0.03, z + dz],
      ],
      ...([0.008, PAINT.iron, 3] as const),
    )
}

/** Where the cook sits when it is quiet, and sees who comes along the road. */
const hideout = (m: Mason, [x, , z]: Vec) => {
  m.at({ x, z, turn: 0.35 }, () => {
    // A mat, and a folding chair with a cloth of stripes
    m.with({ layer: "carpet" }, () =>
      m.lying([0, TOP + 0.045, 0.1], [1.5, 1.2], 0x4a6b62),
    )
    const wood = 0xb98a56
    for (const side of [-0.32, 0.32]) {
      m.rod(
        [
          [side, TOP, 0.42],
          [side, TOP + 0.86, -0.5],
        ],
        0.025,
        wood,
        5,
      )
      m.rod(
        [
          [side, TOP, -0.36],
          [side, TOP + 0.42, 0.44],
        ],
        0.025,
        wood,
        5,
      )
    }
    m.rod(
      [
        [-0.32, TOP + 0.86, -0.5],
        [0.32, TOP + 0.86, -0.5],
      ],
      ...([0.025, wood, 5] as const),
    )
    m.rod(
      [
        [-0.32, TOP + 0.42, 0.44],
        [0.32, TOP + 0.42, 0.44],
      ],
      ...([0.025, wood, 5] as const),
    )
    const hangs = [
      [0.42, 0.44],
      [0.2, 0.2],
      [0.24, -0.08],
      [0.5, -0.3],
      [0.86, -0.5],
    ] as const
    for (let i = 0; i < 4; i += 1)
      for (let by = 0; by < 5; by += 1) {
        const [a, b] = [(by / 5 - 0.5) * 0.6, ((by + 1) / 5 - 0.5) * 0.6]
        const [[low, near], [high, far]] = [hangs[i], hangs[i + 1]]
        m.patch(
          [
            [a, TOP + low, near],
            [b, TOP + low, near],
            [b, TOP + high, far],
            [a, TOP + high, far],
          ],
          by % 2 ? 0xe4dcc8 : 0x3e7a88,
        )
      }
    // A crate for a table: a radio, a mug, and a book that lies open on its face
    m.at({ x: 0.78, z: 0.12, turn: -0.2 }, () => {
      m.with({ layer: "planks" }, () =>
        m.box([0, TOP, 0], [0.56, 0.36, 0.44], 0x9a6e42, { soft: 0.01 }),
      )
      for (const up of [0.1, 0.22])
        m.box([0, TOP + up, 0.222], [0.5, 0.03, 0.01], SOOT, { soft: 0 })
      m.with({ gloss: 0.8 }, () => {
        m.box([-0.1, TOP + 0.36, -0.08], [0.26, 0.17, 0.09], 0xb84a3c, {
          soft: 0.02,
        })
        m.box([-0.14, TOP + 0.39, -0.03], [0.13, 0.11, 0.01], 0xe0d4b8, {
          soft: 0,
        })
        m.rod(
          [
            [-0.2, TOP + 0.52, -0.08],
            [-0.34, TOP + 0.86, -0.14],
          ],
          ...([0.007, ZINC, 3] as const),
        )
        m.post([0.18, TOP + 0.36, -0.08], 0.05, 0.1, 0xe8e2d4, { sides: 9 })
      })
      m.patch(
        [
          [0, TOP + 0.37, 0.16],
          [0.11, TOP + 0.41, 0.16],
          [0.11, TOP + 0.41, 0.0],
          [0, TOP + 0.37, 0.0],
        ],
        0x4a7a9a,
      )
      m.patch(
        [
          [0.11, TOP + 0.41, 0.16],
          [0.22, TOP + 0.37, 0.16],
          [0.22, TOP + 0.37, 0.0],
          [0.11, TOP + 0.41, 0.0],
        ],
        0x5a8aa8,
      )
    })
    // A can for the ends of what is smoked, most of which missed it, and bottles
    m.with({ gloss: 0.7 }, () => {
      m.lathe(
        [-0.6, TOP, 0.35],
        [
          [0.11, 0],
          [0.11, 0.2],
          [0.09, 0.2],
          [0.09, 0.14],
          [0, 0.14],
        ],
        (row) => (row < 2 ? 0xa8443a : 0x8a8478),
        9,
      )
      for (const [px, pz] of [
        [-0.62, -0.1],
        [-0.72, -0.24],
      ])
        m.lathe(
          [px, TOP, pz],
          [
            [0.05, 0],
            [0.05, 0.16],
            [0.02, 0.23],
            [0.02, 0.3],
            [0, 0.3],
          ],
          ...([0x5a3a1e, 7] as const),
        )
      m.rod(
        [
          [-0.95, TOP + 0.05, 0.1],
          [-0.8, TOP + 0.05, 0.22],
        ],
        ...([0.05, 0x5a3a1e, 7] as const),
      )
    })
    for (let i = 0; i < 9; i += 1)
      m.lying(
        [
          -0.62 + (mess(i + 3) - 0.5) * 0.7,
          TOP + 0.052,
          0.45 + (mess(i + 33) - 0.5) * 0.5,
        ],
        ...([[0.07, 0.022], 0xe8dcc4, mess(i) * 4] as const),
      )
  })
}

/** What the firs let fall and the wind has put against the rims, and what came up otherwise. */
const blownThere = (m: Mason, at: At) => {
  for (const [byX, byZ, wide, deep] of [
    [0.03, 0.2, 0.42, 2.4],
    [0.03, 0.75, 0.36, 1.9],
    [0.28, 0.02, 2.8, 0.36],
    [0.6, 0.02, 2.2, 0.3],
    [0.86, 0.02, 1.6, 0.4],
    [0.98, 0.3, 0.26, 1.4],
    [0.3, 0.985, 1.7, 0.2],
    [0.78, 0.985, 1.4, 0.2],
  ] as const) {
    const [x, , z] = at(byX, byZ)
    blot(m, [x, TOP + 0.056, z], [wide, deep], NEEDLES, {
      ...{ seed: byX * 50 + byZ, whole: 0.45, worn: [0.12, 1], sides: 12 },
    })
  }
  // Needles by themselves, more of them near the rims
  for (let i = 0; i < 150; i += 1) {
    const isBack = i % 2 === 0
    const px = isBack ? mess(i) : mess(i) ** 2
    const pz = isBack ? mess(i + 60) ** 2 : mess(i + 60)
    const [x, , z] = at(px, pz)
    m.lying(
      [x, TOP + 0.06, z],
      [0.16 + mess(i + 9) * 0.14, 0.026],
      mixed(0x7a5a3a, 0x3f5a3c, mess(i + 20)),
      mess(i + 30) * 4,
    )
  }
  // Leaves of the one maple there is, red still
  for (let i = 0; i < 16; i += 1) {
    const [x, , z] = at(mess(i + 80), mess(i + 95))
    m.at({ x, y: TOP + 0.062, z, turn: mess(i + 7) * 4 }, () => {
      const color = mixed(0xa8452e, 0xc88a3a, mess(i + 14))
      m.flap([-0.09, 0, 0.03], [0.02, 0.02, 0.08], [0.02, 0.01, -0.08], color)
      m.flap([0.02, 0.02, 0.08], [0.11, 0.05, 0], [0.02, 0.01, -0.08], color)
    })
  }
  // Cones, a ball that no child came back for, and one shoe
  for (let i = 0; i < 9; i += 1) {
    const [x, , z] = at(mess(i + 140) ** 1.6, mess(i + 155) ** 1.4)
    m.ball([x, TOP + 0.06, z], [0.06, 0.05, 0.085], 0x7a5434, 6, 4)
  }
  const [bx, , bz] = at(0.33, 0.93)
  m.with({ gloss: 0.6 }, () =>
    m.ball([bx, TOP + 0.17, bz], [0.16, 0.16, 0.16], 0xc8463a, 12, 8),
  )
  const [sx, , sz] = at(0.9, 0.84)
  m.at({ x: sx, y: TOP + 0.03, z: sz, turn: 0.6 }, () => {
    m.box([0, 0, 0], [0.13, 0.04, 0.34], 0xe4dcc8, { soft: 0.02 })
    m.box([0, 0.04, -0.06], [0.12, 0.1, 0.2], 0x3f5a8a, { soft: 0.03 })
    m.ball([0, 0.05, 0.1], [0.06, 0.05, 0.07], 0x3f5a8a, 7, 4)
  })
  // A bough that a storm has put there
  const [x, , z] = at(0.2, 0.2)
  const along = (far: number, side = 0): Vec => [
    x + far * 0.9 + side * 0.35,
    TOP + 0.1 + Math.abs(side) * 0.03,
    z - far * 0.35 + side * 0.9,
  ]
  m.rod([along(-0.9), along(0), along(0.9)], 0.035, PAINT.bark, 5)
  m.with({ layer: "needles", gloss: 0.27 }, () => {
    for (let i = 0; i < 6; i += 1)
      for (const side of [-1, 1]) {
        const far = -0.6 + i * 0.24
        const long = 0.62 - i * 0.05
        const four = [
          along(far),
          along(far + 0.42, side * long),
          along(far + 0.5, side * long * 0.5),
          along(far + 0.28),
        ] as const
        const green = mixed(0x2f5a44, 0x4c7a56, mess(i + side))
        m.patch(
          side > 0 ? four : [four[3], four[2], four[1], four[0]],
          green,
          undefined,
          undefined,
          side > 0 ? [0, 1, 1, 0] : [0, 1, 1, 0],
        )
      }
  })
}

/** The boxes that keep the neon humming, and the cables that go to it. */
const humming = (m: Mason, { x, y: z, width, depth }: Piece) => {
  const front = z + depth - RIM
  for (const by of [0.36, 0.5, 0.64]) {
    const px = x + width * by
    m.with({ gloss: 0.5 }, () =>
      m.box([px, TOP + 0.05, front - 1.15], [0.5, 0.26, 0.32], 0x4a5262, {
        soft: 0.03,
      }),
    )
    m.box(
      [px + 0.12, TOP + 0.16, front - 0.985],
      [0.14, 0.09, 0.01],
      0xe0b43c,
      {
        soft: 0,
      },
    )
    m.rod(
      [
        [px - 0.15, TOP + 0.1, front - 1],
        [px - 0.3, TOP + 0.05, front - 0.6],
        [px - 0.1, TOP + 0.06, front - 0.25],
        [px - 0.1, TOP + 0.45, front - 0.05],
      ],
      ...([0.02, SOOT, 5] as const),
    )
  }
  const along = Array.from({ length: 13 }, (_, i): Vec => [
    x + width * (0.36 + i * 0.047),
    TOP + 0.055,
    front - 1.35 + (mess(i + 5) - 0.5) * 0.18,
  ])
  m.rod(along, 0.022, SOOT, 5)
}

/** All of it is of the house's `part`, to go away with the roof. */
export const layOnDiner = (
  { m }: Pick<Tools, "m">,
  diner: Piece,
  part: number,
) =>
  m.with({ house: part }, () => {
    const { x, y: z, width, depth } = diner
    const at: At = (byX, byZ, up = 0) => [
      x + RIM + byX * (width - 2 * RIM),
      TOP + up,
      z + RIM + byZ * (depth - 2 * RIM),
    ]
    felt(m, diner, at)
    patches(m, at)
    water(m, at)
    exhaust(m, at(0.52, 0.16))
    cooler(m, at(0.24, 0.32))
    SKYLIGHTS.forEach(([byX, byZ], i) => skylight(m, at(byX, byZ), i * 30))
    hatch(m, at(0.82, 0.14))
    vents(m, at)
    antenna(m, at(0.08, 0.86))
    hideout(m, at(0.83, 0.5))
    humming(m, diner)
    blownThere(m, at)
  })
