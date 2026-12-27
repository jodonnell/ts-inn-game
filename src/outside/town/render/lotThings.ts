import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, pick } from "./building"
import { CHROME } from "./carParts"
import type { Mason, Vec } from "./mason"
import { blot } from "./stains"
import type { Make } from "./streetThings"

/* What stands about in a lot by night: a phone booth, bins that are full, and a stump. */

const [SOOT, RUST, MOSS] = [0x20202a, 0x7a4630, 0x5c7a3c]

const needlesOn = (
  m: Mason,
  y: number,
  half: number,
  many: number,
  seed: number,
) => {
  for (let i = 0; i < many; i += 1)
    m.lying(
      [
        (mess(seed + i) - 0.5) * 2 * half,
        y,
        (mess(seed + i + 50) - 0.5) * 2 * half,
      ],
      ...([[0.12, 0.018], 0x7a5c3a, mess(seed + i + 90) * 4] as const),
    )
}

/** Red, with glass in small panes, and the only light far and wide that is for nobody. */
export const phoneBooth: Make = ({ m, shine }, w) => {
  const [half, red, deep] = [w / 2, PAINT.red, 0x8a2a28]
  const post = half - 0.06
  m.box([0, 0, 0], [w + 0.08, 0.1, w + 0.08], 0x8a8690, { soft: 0.03 })
  m.with({ layer: "slabs" }, () =>
    m.lying([0, 0.105, 0], [w - 0.1, w - 0.1], 0x6a6470),
  )
  m.with({ gloss: 0.8 }, () => {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        m.box([x * post, 0.08, z * post], [0.12, 2.06, 0.12], red, {
          soft: 0.025,
        })
        m.box([x * post, 0.08, z * post], [0.15, 0.16, 0.15], deep, {
          soft: 0.02,
        })
      }
    // The two sides that are seen from without: panels below, and bars for panes above
    for (const turn of [0, 1])
      m.at({ turn }, () => {
        const isDoor = turn === 0
        m.at(
          isDoor
            ? { x: -post + 0.05, z: post, turn: -0.42 }
            : { x: -post + 0.05, z: post },
          () => {
            const wide = isDoor ? w * 0.42 : w - 0.22
            const mid = wide / 2
            m.box([mid, 0.12, 0], [wide, 0.5, 0.05], red, { soft: 0.015 })
            m.box([mid, 0.2, 0.026], [wide - 0.16, 0.34, 0.02], deep, {
              soft: 0.01,
            })
            for (const x of [0.02, wide - 0.02])
              m.box([x, 0.6, 0], [0.045, 1.42, 0.05], red, { soft: 0.01 })
            const across = isDoor ? 1 : 2
            for (let i = 1; i <= across; i += 1)
              m.box(
                [(i / (across + 1)) * wide, 0.6, 0],
                [0.025, 1.42, 0.035],
                red,
                { soft: 0 },
              )
            for (let i = 0; i < 5; i += 1)
              m.box(
                [mid, 0.6 + i * 0.35, 0],
                [wide, i % 4 ? 0.025 : 0.05, 0.035],
                red,
                { soft: 0 },
              )
            if (isDoor)
              m.with({ gloss: 1 }, () =>
                m.rod(
                  [
                    [wide - 0.03, 0.92, 0.04],
                    [wide - 0.03, 0.96, 0.09],
                    [wide - 0.03, 1.22, 0.09],
                    [wide - 0.03, 1.26, 0.04],
                  ],
                  0.014,
                  CHROME,
                  5,
                ),
              )
            // What the lamp within shows of the dirt on its panes
            m.with({ gloss: 0.95 }, () => {
              for (let i = 0; i < 3; i += 1)
                m.patch(
                  [
                    [mid - 0.1 + i * 0.06, 0.66 + i * 0.4, 0.004],
                    [mid - 0.06 + i * 0.06, 0.66 + i * 0.4, 0.004],
                    [mid + 0.08 + i * 0.06, 0.9 + i * 0.4, 0.004],
                    [mid + 0.04 + i * 0.06, 0.9 + i * 0.4, 0.004],
                  ],
                  0x7a90b0,
                )
            })
          },
        )
      })
    // A lintel, a cornice, and a roof that is domed for the rain
    m.box([0, 2.12, 0], [w + 0.02, 0.26, w + 0.02], red, { soft: 0.03 })
    m.box([0, 2.36, 0], [w + 0.12, 0.05, w + 0.12], deep, { soft: 0.015 })
    m.box([0, 2.41, 0], [w - 0.02, 0.07, w - 0.02], red, { soft: 0.07 })
    m.box([0, 2.46, 0], [w - 0.3, 0.07, w - 0.3], mixed(red, 0xffffff, 0.08), {
      soft: 0.07,
    })
  })
  // Its two lit signs, with a handset on each, for whoever can't read
  for (const turn of [0, 1])
    m.at({ turn }, () => {
      m.with({ glow: 1.05 }, () =>
        m.box([0, 2.155, half], [w * 0.8, 0.17, 0.04], 0xffeec2, {
          soft: 0.01,
        }),
      )
      const z = half + 0.024
      m.rod(
        [
          [-0.1, 2.21, z],
          [-0.05, 2.255, z],
          [0.05, 2.255, z],
          [0.1, 2.21, z],
        ],
        0.018,
        0x9a2c2a,
        5,
      )
      for (const x of [-0.11, 0.11])
        m.box([x, 2.185, z], [0.06, 0.05, 0.02], 0x9a2c2a, { soft: 0.01 })
      for (const x of [-0.29, 0.29])
        m.box([x, 2.225, z - 0.006], [0.2, 0.02, 0.012], 0x9a2c2a, { soft: 0 })
    })
  // Two walls inside, of boards that everybody has written on
  m.box([0, 0.1, -post], [w - 0.12, 2.04, 0.05], 0xa8443c, { soft: 0 })
  m.box([-post, 0.1, 0], [0.05, 2.04, w - 0.12], 0x9a3c36, { soft: 0 })
  for (let i = 0; i < 11; i += 1) {
    const [x, y] = [(mess(i + 3) - 0.5) * 0.7, 0.75 + mess(i + 17) * 1.1]
    m.box(
      [x, y, -post + 0.027],
      [0.05 + mess(i) * 0.09, 0.016, 0.004],
      i % 3 ? 0xe8dcc4 : SOOT,
      { soft: 0 },
    )
  }
  for (const [x, y, own] of [
    [-0.32, 1.45, 0xe0c060],
    [-0.36, 1.22, 0x8ab8c8],
    [0.33, 1.52, 0xe8a0a8],
  ])
    m.box([x, y, -post + 0.028], [0.11, 0.15, 0.006], own, { soft: 0 })
  // The telephone: a dial, a slot, and a mouth for coins to come out of
  const back = -post + 0.12
  m.with({ gloss: 0.85 }, () => {
    m.box([0.02, 1.02, back], [0.34, 0.56, 0.18], 0x2a2c38, { soft: 0.04 })
    m.box([0.02, 0.98, back + 0.02], [0.5, 0.04, 0.3], 0x7a4a3a, { soft: 0.01 })
  })
  m.with({ gloss: 1 }, () => {
    m.rod(
      [
        [0.06, 1.27, back + 0.08],
        [0.06, 1.27, back + 0.105],
      ],
      0.095,
      CHROME,
      12,
    )
    m.box([0.06, 1.47, back + 0.09], [0.12, 0.03, 0.02], CHROME, { soft: 0 })
    m.box([-0.03, 1.06, back + 0.09], [0.1, 0.07, 0.02], CHROME, { soft: 0 })
    m.rod(
      [
        [-0.12, 1.46, back + 0.09],
        [-0.17, 1.46, back + 0.13],
      ],
      0.02,
      CHROME,
      5,
    )
  })
  for (let i = 0; i < 8; i += 1) {
    const way = (i / 8) * Math.PI * 2
    m.box(
      [
        0.06 + Math.sin(way) * 0.062,
        1.26 + Math.cos(way) * 0.062,
        back + 0.112,
      ],
      [0.022, 0.022, 0.006],
      SOOT,
      { soft: 0 },
    )
  }
  // Its receiver hangs down, on a cable that still swings, or so one thinks.
  m.with({ gloss: 0.8 }, () => {
    m.rod(
      [
        [-0.12, 1.1, back + 0.08],
        [0.02, 0.86, back + 0.2],
        [0.16, 0.8, back + 0.34],
        [0.22, 0.62, back + 0.4],
      ],
      0.014,
      0x9aa2b2,
      5,
    )
    m.rod(
      [
        [0.22, 0.62, back + 0.4],
        [0.23, 0.38, back + 0.42],
      ],
      0.026,
      0x2a2c38,
      7,
    )
    for (const y of [0.61, 0.38])
      m.ball([0.25, y, back + 0.42], [0.05, 0.045, 0.05], 0x2a2c38, 8, 5)
  })
  // The book of numbers on its chain, open where a page is gone
  m.at({ x: 0.3, y: 1.025, z: back + 0.06, turn: 0.15 }, () => {
    m.box([0, 0, 0], [0.2, 0.05, 0.16], 0xe0c060, { soft: 0.01 })
    m.box([0, 0.05, 0], [0.18, 0.012, 0.14], 0xe8e2d0, { soft: 0 })
  })
  for (const [x, z] of [
    [-0.2, 0.2],
    [0.1, 0.05],
    [0.24, 0.3],
  ])
    m.lying([x, 0.112, z], [0.1, 0.07], 0xd4d0c4, x * 5)
  needlesOn(m, 2.535, half * 0.6, 9, 4)
  m.with({ layer: "grass" }, () =>
    m.ball([-half * 0.6, 2.47, -half * 0.5], [0.22, 0.05, 0.16], MOSS, 8, 4),
  )
  shine([0, 1.9, 0.1], 0xffe6b0, 1, 4)
}

/** Sawn through long ago: rings, a split, moss, and an axe's marks. */
export const sawnStump: Make = ({ m }, w, _d, seed) => {
  const [wide, tall] = [w * 0.42, 0.34 + mess(seed) * 0.25]
  const sides = 14
  const edge = (i: number, far: number, y: number): Vec => {
    const way = ((i % sides) / sides) * Math.PI * 2
    const by = far * (0.94 + mess(seed + (i % sides) * 3) * 0.12)
    return [Math.sin(way) * by, y, Math.cos(way) * by]
  }
  m.with({ layer: "bark" }, () => {
    for (let i = 0; i < sides; i += 1) {
      m.patch(
        [
          edge(i, wide * 1.22, 0),
          edge(i + 1, wide * 1.22, 0),
          edge(i + 1, wide, 0.16),
          edge(i, wide, 0.16),
        ],
        0x57463a,
      )
      m.patch(
        [
          edge(i, wide, 0.16),
          edge(i + 1, wide, 0.16),
          edge(i + 1, wide * 0.97, tall),
          edge(i, wide * 0.97, tall),
        ],
        0x6a5546,
      )
    }
    // Roots that go down into the ground
    for (let i = 0; i < 6; i += 1)
      m.at({ turn: i * 0.67 + mess(seed + i) * 0.4 }, () => {
        const long = wide * (1.6 + mess(seed + i + 9) * 0.35)
        const top: Vec = [0, 0.24, wide * 0.9]
        m.flap([-0.12, 0, wide * 0.95], [0, 0.015, long], top, 0x57463a)
        m.flap([0, 0.015, long], [0.12, 0, wide * 0.95], top, 0x4c3b32)
      })
  })
  // Rings, light and dark in turns, about a middle that isn't its middle
  const rings = 7
  for (let ring = 0; ring < rings; ring += 1) {
    const at = (i: number, by: number): Vec => {
      const share = by / rings
      const [x, y, z] = edge(i, wide * 0.97 * share, tall)
      return [x + 0.05 * (1 - share), y, z - 0.03 * (1 - share)]
    }
    const color = ring === rings - 1 ? 0x6a4e38 : ring % 2 ? 0xc09a68 : 0x9a7448
    for (let i = 0; i < sides; i += 1)
      m.patch(
        [at(i, ring + 1), at(i + 1, ring + 1), at(i + 1, ring), at(i, ring)],
        color,
      )
  }
  for (const [turn, long] of [
    [0.3, 0.8],
    [1.7, 0.55],
    [2.9, 0.7],
  ])
    m.at({ turn }, () =>
      m.flap(
        [-0.022, tall + 0.004, wide * long],
        [0.022, tall + 0.004, wide * long],
        [0, tall + 0.004, 0.02],
        0x3a2a20,
      ),
    )
  m.with({ layer: "grass" }, () => {
    m.ball([-wide * 0.62, tall, wide * 0.5], [0.17, 0.06, 0.15], MOSS, 8, 4)
    m.ball([wide * 0.5, 0.05, wide * 0.95], [0.2, 0.09, 0.12], MOSS, 8, 4)
  })
  // Mushrooms in steps up its side
  for (let i = 0; i < 4; i += 1)
    m.ball(
      [wide * (0.62 + i * 0.09), 0.13 + i * 0.07, wide * (0.72 - i * 0.12)],
      [0.09, 0.025, 0.08],
      0x9a7c58,
      8,
      4,
    )
  blot(m, [0, 0.02, 0], [wide * 1.7, wide * 1.7], 0x5a4632, {
    ...{ seed, whole: 0.6, worn: [0.1, 1], sides: 12 },
  })
}

/** Full, one lid open, and with something beside it that was too large. */
export const fullDumpster: Make = ({ m }, w, d, seed) => {
  const color = pick([0x3c6a50, 0x3f5f7c, 0x6a4a3a], seed)
  const dark = mixed(color, 0x101018, 0.35)
  const [half, deep, high] = [w / 2, d / 2, 1.08]
  const wall = (z: number, y: number, by: number): Vec => [by, y, z]
  m.with({ gloss: 0.4 }, () => {
    // Its front leans out; its sides go along with it.
    m.patch(
      [
        wall(deep * 0.86, 0.16, -half),
        wall(deep * 0.86, 0.16, half),
        wall(deep, high, half),
        wall(deep, high, -half),
      ],
      color,
    )
    m.patch(
      [
        wall(deep * 0.86, 0.16, half),
        wall(-deep, 0.16, half),
        wall(-deep, high, half),
        wall(deep, high, half),
      ],
      color,
    )
    m.patch(
      [
        wall(-deep, 0.16, -half),
        wall(deep * 0.86, 0.16, -half),
        wall(deep, high, -half),
        wall(-deep, high, -half),
      ],
      color,
    )
    for (let i = 0; i <= 5; i += 1) {
      const x = -half + 0.08 + (i / 5) * (w - 0.16)
      m.patch(
        [
          [x - 0.035, 0.18, deep * 0.86 + 0.045],
          [x + 0.035, 0.18, deep * 0.86 + 0.045],
          [x + 0.035, high, deep + 0.045],
          [x - 0.035, high, deep + 0.045],
        ],
        dark,
      )
      m.patch(
        [
          [x + 0.035, 0.18, deep * 0.86 + 0.045],
          [x + 0.035, 0.18, deep * 0.86],
          [x + 0.035, high, deep],
          [x + 0.035, high, deep + 0.045],
        ],
        dark,
      )
    }
    for (const z of [-0.55, 0, 0.5])
      m.box([half + 0.015, 0.18, z * deep], [0.03, 0.88, 0.07], dark, {
        soft: 0,
      })
    // A rim of steel, and the pockets that it is lifted by
    m.box([0, high - 0.03, deep], [w + 0.08, 0.08, 0.08], dark, { soft: 0.015 })
    m.box([0, high - 0.03, -deep], [w + 0.08, 0.08, 0.08], dark, {
      soft: 0.015,
    })
    for (const side of [-1, 1]) {
      m.box([side * half, high - 0.03, 0], [0.08, 0.08, d], dark, {
        soft: 0.015,
      })
      m.box([side * (half + 0.04), 0.58, 0.02], [0.1, 0.17, d * 0.62], dark, {
        soft: 0.02,
      })
    }
    // One lid is shut, and has ribs.
    m.box([-half * 0.51, high + 0.05, 0], [w * 0.48, 0.045, d + 0.08], SOOT, {
      soft: 0.02,
    })
    for (const x of [0.2, 0.4, 0.6, 0.8])
      m.box(
        [-half + x * w * 0.5, high + 0.09, 0],
        [0.05, 0.03, d - 0.05],
        0x2c2c38,
        { soft: 0.01 },
      )
    // The other hangs down behind.
    m.box(
      [half * 0.5, high - 0.02, -deep - 0.06],
      [w * 0.47, 0.09, 0.05],
      SOOT,
      { soft: 0.02 },
    )
  })
  for (const x of [-0.8, 0.8])
    m.rod(
      [
        [half * x, 0.08, deep * 0.6],
        [half * x + 0.06, 0.08, deep * 0.6],
      ],
      0.08,
      PAINT.rubber,
      8,
    )
  // Rust along its foot, and what ran down it
  m.with({ layer: "worn" }, () =>
    m.patch(
      [
        [-half, 0.16, deep * 0.86 + 0.012],
        [half, 0.16, deep * 0.86 + 0.012],
        [half, 0.62, deep * 0.94 + 0.012],
        [-half, 0.62, deep * 0.94 + 0.012],
      ],
      ...([RUST, undefined, undefined, [0.1, 0.1, 1, 1]] as const),
    ),
  )
  // Its inside, as far as one looks into it
  m.patch(
    [
      [0, 0.8, -deep + 0.045],
      [half - 0.02, 0.8, -deep + 0.045],
      [half - 0.02, high, -deep + 0.045],
      [0, high, -deep + 0.045],
    ],
    dark,
  )
  // Bags with a knot each, boxes, and a pie tin
  m.patch(
    [
      [0.02, high - 0.2, deep - 0.05],
      [half - 0.05, high - 0.2, deep - 0.05],
      [half - 0.05, high - 0.2, -deep + 0.05],
      [0.02, high - 0.2, -deep + 0.05],
    ],
    0x15151c,
  )
  const bag = ([x, y, z]: Vec, size: number, own: number) =>
    m.with({ gloss: 0.45 }, () => {
      m.lathe(
        [x, y, z],
        [
          [size * 0.8, 0],
          [size, size * 0.4],
          [size * 0.82, size * 0.95],
          [size * 0.2, size * 1.3],
          [size * 0.06, size * 1.36],
          [size * 0.2, size * 1.62],
        ],
        (row, side) =>
          row < 4 ? mixed(own, 0x6a7488, side % 2 ? 0.16 : 0) : 0xb84a3a,
        9,
      )
    })
  bag([half * 0.24, high - 0.24, -deep * 0.2], 0.27, 0x24242c)
  bag([half * 0.62, high - 0.2, deep * 0.2], 0.29, 0x2c2a34)
  bag([half * 0.7, high - 0.26, -deep * 0.5], 0.24, 0xc9c2b0)
  bag([-half * 0.55, 0, deep + 0.14], 0.24, 0x24242c)
  m.with({ gloss: 1 }, () =>
    m.lathe(
      [half * 0.34, high + 0.02, deep * 0.52],
      [
        [0.1, 0],
        [0.16, 0.04],
        [0.14, 0.04],
        [0.09, 0.01],
        [0, 0.01],
      ],
      0xaab2c0,
      11,
    ),
  )
  m.at({ x: half * 0.3, y: 0, z: deep + 0.14, turn: 0.12 }, () => {
    m.box([0, 0, 0], [0.44, 0.3, 0.3], 0xa8804e, { soft: 0.01 })
    m.box([0, 0.3, 0], [0.06, 0.006, 0.3], 0xd8c49a, { soft: 0 })
    m.flap([-0.22, 0.3, 0.15], [0.22, 0.3, 0.15], [0.1, 0.34, 0.3], 0x97703f)
  })
  blot(m, [half * 0.4, 0.016, deep + 0.18], [0.7, 0.26], 0x1c1a1c, {
    ...{ seed, worn: [0.2, 1], gloss: 0.4 },
  })
}
