import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, pick, type Tools } from "./building"
import { upright } from "./dinerWalls"
import type { Mason, Vec } from "./mason"
import type { Make } from "./streetThings"

/*
 * The shop of the station, as it was left in the middle of a night shift: what it sells, in tins
 * and bottles and bags, half of it gone, and the light of the fridges over the floor.
 */

const both = (en: string, es: string) => ({ en, es })
const [SOOT, STEEL, CARD] = [0x1b1c22, 0x8d95a5, 0xa58458]
const COOL = 0xc4ecee
/** Printed long ago, and not bright any more */
const LABELS = [
  ...[0xa83c32, 0xc8962e, 0x2f6488, 0x44785a, 0xb8b09a, 0x7a3e5a],
  ...[0xb8683a, 0x5a7a84, 0x8a8a4a],
] as const

const tin = (m: Mason, at: Vec, color: number, size = 1) => {
  const [r, high] = [0.05 * size, 0.13 * size]
  m.with({ gloss: 0.5 }, () =>
    m.lathe(
      at,
      [
        [r, 0],
        [r, high * 0.16],
        [r, high * 0.84],
        [r, high],
        [0, high],
      ],
      (row) => (row === 1 ? color : 0x9aa0a8),
      8,
    ),
  )
}
const flask = (m: Mason, at: Vec, color: number, high = 0.27, cap = 0xb8b4a4) =>
  m.with({ gloss: 0.9 }, () =>
    m.lathe(
      at,
      [
        [0.042, 0],
        [0.044, high * 0.24],
        [0.044, high * 0.56],
        [0.017, high * 0.8],
        [0.018, high],
        [0, high],
      ],
      (row) =>
        row === 1 ? mixed(color, 0xd8d0b8, 0.7) : row > 2 ? cap : color,
      7,
    ),
  )
const packet = (m: Mason, [x, y, z]: Vec, color: number, own: number) => {
  const [wide, high] = [0.11 + mess(own) * 0.05, 0.17 + mess(own + 1) * 0.08]
  m.at({ x, y, z, turn: (mess(own + 2) - 0.5) * 0.24 }, () => {
    m.box([0, 0, 0], [wide, high, 0.07], color, { soft: 0.008 })
    for (const side of [-1, 1])
      m.box(
        [0, high * 0.42, side * 0.036],
        [wide * 0.8, high * 0.3, 0.003],
        ...([mixed(color, 0xe8dcc0, 0.65), { soft: 0 }] as const),
      )
  })
}
/** Crisps, or what was called so */
const bag = (m: Mason, [x, y, z]: Vec, color: number, own: number) => {
  m.with({ gloss: 0.7 }, () => {
    m.ball([x, y + 0.1, z], [0.075, 0.1, 0.04], color, 8, 5)
    m.box([x, y + 0.18, z], [0.12, 0.025, 0.012], mixed(color, 0xffffff, 0.3), {
      soft: 0,
    })
  })
  m.ball(
    [x, y + 0.1, z + 0.022],
    [0.04, 0.045, 0.024],
    ...([pick([0xd8c890, 0xc8c4b4], own), 6, 4] as const),
  )
}

/** Something or other that is for sale */
const ware = (m: Mason, at: Vec, own: number, kind: number) => {
  const color = pick(LABELS, own)
  if (kind === 0) {
    tin(m, at, color)
    if (mess(own + 5) > 0.55) tin(m, [at[0], at[1] + 0.13, at[2]], color)
  } else if (kind === 1) packet(m, at, color, own)
  else if (kind === 2) bag(m, at, color, own)
  else flask(m, at, color)
}

/** Two doors of glass with light behind, where the cold drinks were */
export const coldCase: Make = ({ m, shine }: Tools, w, d, seed) => {
  const [high, front] = [1.72, d / 2]
  const SHELL = 0xbcc6c8
  m.with({ gloss: 0.6 }, () => {
    m.box([0, 0, -front + 0.05], [w, high, 0.1], SHELL, { soft: 0.02 })
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05])
      m.box([x, 0, 0], [0.1, high, d], SHELL, { soft: 0.03 })
    m.box([0, high - 0.2, -0.02], [w, 0.22, d - 0.04], 0xa4aeb0, { soft: 0.03 })
    m.box([0, high - 0.19, front - 0.02], [w - 0.02, 0.17, 0.04], 0x2f5f94, {
      soft: 0.008,
    })
    m.box([0, 0, 0], [w, 0.2, d], 0x59626c, { soft: 0.02 })
  })
  for (let i = 0; i < 9; i += 1)
    m.box(
      [(i / 8 - 0.5) * w * 0.84, 0.05, front + 0.002],
      [0.17, 0.018, 0.004],
      ...([SOOT, { soft: 0 }] as const),
    )
  // The wall behind the shelves, lit from over the doors
  m.with({ glow: 0.85 }, () => {
    for (const [low, up, color] of [
      [0.2, 0.7, 0x4c7078],
      [0.7, 1.15, 0x6c9aa0],
      [1.15, high - 0.2, 0x9cccd0],
    ] as const)
      m.patch(
        [
          [-w / 2 + 0.1, low, -front + 0.11],
          [w / 2 - 0.1, low, -front + 0.11],
          [w / 2 - 0.1, up, -front + 0.11],
          [-w / 2 + 0.1, up, -front + 0.11],
        ],
        color,
      )
  })
  m.with({ glow: 1.5 }, () =>
    m.box([0, high - 0.235, front - 0.14], [w - 0.3, 0.03, 0.04], 0xdcfaff, {
      soft: 0,
    }),
  )
  for (const [row, y] of [0.22, 0.6, 0.98, 1.3].entries()) {
    if (row > 0)
      m.with({ gloss: 0.6 }, () =>
        m.box([0, y - 0.02, 0], [w - 0.2, 0.018, d - 0.24], 0x7c8c94, {
          soft: 0,
        }),
      )
    if (row === 3) continue
    let color: number = LABELS[0]
    for (let x = -w / 2 + 0.18; x < w / 2 - 0.14; x += 0.112) {
      const own = seed + row * 31 + x * 17
      // The same kind stands together, and the best have gone first.
      if (mess(Math.floor(x * 3) + row * 7 + seed) > 0.4)
        color = LABELS[Math.floor(mess(Math.floor(x * 3) + row) * 9)]
      if (mess(own + 1) < 0.34) continue
      m.with({ glow: 0.42 }, () => {
        const z = front - 0.2 - mess(own + 2) * 0.08
        if (row === 1) tin(m, [x, y, z], color, 1.1)
        else flask(m, [x, y, z], mixed(color, 0x1c2a28, 0.2), 0.29)
      })
    }
  }
  // Its doors: frames, long handles, and what is reflected
  const each = (w - 0.12) / 3
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * each
    const isOpen = i === Math.floor(mess(seed) * 3)
    const leaf = () => {
      m.with({ gloss: 0.8 }, () => {
        for (const side of [-1, 1])
          m.box(
            [side * (each / 2 - 0.025), 0.2, 0],
            [0.04, high - 0.41, 0.035],
            ...([0x454c56, { soft: 0.006 }] as const),
          )
        for (const y of [0.2, high - 0.25])
          m.box([0, y, 0], [each, 0.045, 0.035], 0x454c56, { soft: 0.006 })
        m.rod(
          [
            [each / 2 - 0.07, 0.68, 0.03],
            [each / 2 - 0.07, 1.12, 0.03],
          ],
          ...([0.014, 0xc4ccd8, 5] as const),
        )
      })
      m.with({ gloss: 1, glow: 0.2 }, () => {
        for (const [at, wide] of [
          [-0.2, 0.03],
          [-0.14, 0.012],
        ])
          m.patch(
            [
              [at, 0.3, 0.012],
              [at + wide, 0.3, 0.012],
              [at + wide + 0.24, 1.4, 0.012],
              [at + 0.24, 1.4, 0.012],
            ],
            0x5c8088,
          )
      })
    }
    // One was never shut again, by a hand's width.
    if (isOpen)
      m.at({ x: x - each / 2, z: front - 0.02, turn: -0.12 }, () =>
        m.at({ x: each / 2 }, leaf),
      )
    else m.at({ x, z: front - 0.02 }, leaf)
  }
  // On top: a box, dust, and a sheet that says until when it was good
  m.at({ x: w * 0.24, y: high + 0.02, turn: 0.2 }, () => {
    m.box([0, 0, 0], [0.5, 0.24, 0.36], CARD, { soft: 0.01 })
    m.box([0, 0.24, 0], [0.06, 0.003, 0.36], 0xc8b890, { soft: 0 })
  })
  m.box([-w * 0.3, high + 0.02, 0.02], [0.4, 0.05, 0.3], 0x7c6a4c, {
    soft: 0.008,
  })
  shine([0, 1.1, front + 0.35], COOL, 0.75, 2.6)
}

/** Boards on both sides of a wall with holes, for one to see over it, and more gaps than goods */
export const gondola: Make = ({ m }: Tools, w, d, seed) => {
  const high = 1.36
  m.with({ gloss: 0.3 }, () => {
    m.box([0, 0, 0], [w, 0.14, d], 0x59626c, { soft: 0.015 })
    m.box([0, 0.14, 0], [w - 0.04, high - 0.2, 0.05], 0xa8a48e, { soft: 0 })
    for (const x of [-w / 2 + 0.02, w / 2 - 0.02])
      m.box([x, 0.1, 0], [0.04, high - 0.1, 0.14], 0x6c747e, { soft: 0.008 })
    m.box([0, high - 0.06, 0], [w, 0.05, 0.12], 0x2f5f94, { soft: 0.01 })
  })
  const levels = [0.14, 0.55, 0.93]
  for (const side of [-1, 1])
    for (const [row, y] of levels.entries()) {
      const deep = (d / 2 - 0.04) * (row === 0 ? 1 : 0.86)
      const middle = side * (0.025 + deep / 2)
      const edge = side * (0.025 + deep)
      m.with({ gloss: 0.3 }, () => {
        m.box([0, y - 0.02, middle], [w - 0.04, 0.024, deep], 0xb0b4ac, {
          soft: 0,
        })
        m.box([0, y - 0.035, edge], [w - 0.04, 0.05, 0.014], 0xd2a838, {
          soft: 0,
        })
      })
      // What it costs, on little cards
      for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.42)
        if (mess(seed + x * 9 + row) > 0.3)
          m.box(
            [x, y - 0.032, edge + side * 0.009],
            [0.09, 0.042, 0.003],
            ...([0xe0dcc8, { soft: 0 }] as const),
          )
      for (let x = -w / 2 + 0.13; x < w / 2 - 0.1; x += 0.155) {
        const own = seed + side * 40 + row * 17 + x * 23
        const by = Math.floor((x + w / 2) / 0.75) + row * 5 + side * 11 + seed
        // Whole stretches of it are bare.
        if (mess(by) < 0.24 || mess(own) < 0.26) continue
        const z = middle + side * (mess(own + 1) - 0.3) * deep * 0.4
        ware(m, [x, y, z], own, Math.floor(mess(by + 2) * 4))
      }
    }
  // Something has fallen over, up there and down here.
  m.with({ gloss: 0.5 }, () =>
    m.rod(
      [
        [w * 0.2, high + 0.04, -0.02],
        [w * 0.2 + 0.13, high + 0.04, 0.02],
      ],
      ...([0.05, LABELS[1], 8] as const),
    ),
  )
  packet(m, [-w * 0.32, high - 0.01, 0], LABELS[3], seed + 3)
}

/** What one pays at, with all that is meant to be taken along at the last moment */
export const shopDesk: Make = ({ m }: Tools, w, d, seed) => {
  const [high, wide] = [0.92, d - 0.1]
  m.with({ layer: "planks" }, () => {
    m.box([0, 0.08, 0], [w - 0.04, high - 0.14, wide], 0x84604a, { soft: 0.01 })
    m.box([0, 0, 0], [w - 0.12, 0.09, wide - 0.1], SOOT, { soft: 0 })
  })
  // The customers' side is boarded and kicked, with shelves of sweets in it.
  for (const side of [-1, 1]) {
    const z = side * (wide / 2 + 0.006)
    for (let i = 0; i < 5; i += 1) {
      const x = -w / 2 + (i + 0.5) * (w / 5)
      m.box(
        [x, 0.12, z],
        [w / 5 - 0.05, 0.6, 0.02],
        i % 2 ? 0x9a7256 : 0x8e684e,
        {
          soft: 0.006,
        },
      )
    }
    m.box([0, 0.72, z], [w - 0.04, 0.05, 0.03], 0x2f5f94, { soft: 0 })
    m.with({ layer: "worn", gloss: 0 }, () =>
      m.patch(
        side > 0
          ? [
              [-w / 2, 0.1, z * 1.03],
              [w / 2, 0.1, z * 1.03],
              [w / 2, 0.4, z * 1.03],
              [-w / 2, 0.4, z * 1.03],
            ]
          : [
              [w / 2, 0.1, z * 1.03],
              [-w / 2, 0.1, z * 1.03],
              [-w / 2, 0.4, z * 1.03],
              [w / 2, 0.4, z * 1.03],
            ],
        ...([0x33261e, undefined, undefined, [0.3, 0.3, 1, 1]] as const),
      ),
    )
  }
  m.with({ gloss: 0.7 }, () => {
    m.box([0, high - 0.06, 0], [w, 0.06, d], 0xc0beae, { soft: 0.015 })
    m.box([0, high - 0.05, 0], [w + 0.012, 0.03, d + 0.012], 0x9aa2ac, {
      soft: 0,
    })
  })
  // Sweets in a stand of three steps, before whoever pays
  m.at({ x: -w * 0.24, y: high, z: -d * 0.18 }, () => {
    for (let row = 0; row < 3; row += 1) {
      const [y, z] = [row * 0.075, row * 0.1 - 0.1]
      m.box([0, 0, z], [0.72, y + 0.05, 0.1], 0x7a3a34, { soft: 0.006 })
      for (let i = 0; i < 7; i += 1)
        if (mess(seed + row * 9 + i) > 0.24)
          m.box(
            [-0.3 + i * 0.1, y + 0.05, z],
            [0.075, 0.035 + mess(seed + i) * 0.02, 0.07],
            ...([pick(LABELS, seed + row * 5 + i), { soft: 0.006 }] as const),
          )
    }
  })
  // A jar of jerky, a glass for matches, a bell, a paper of the day it was
  m.with({ gloss: 1 }, () => {
    m.lathe(
      [w * 0.12, high, -d * 0.22],
      [
        [0.085, 0],
        [0.09, 0.17],
        [0.06, 0.2],
        [0.065, 0.24],
        [0, 0.25],
      ],
      (row) => (row === 0 ? 0x6e3a26 : row === 1 ? 0x8aa0a0 : 0xa83c32),
      11,
    )
    m.ball(
      [w * 0.3, high + 0.02, -d * 0.2],
      [0.05, 0.04, 0.05],
      PAINT.brass,
      9,
      5,
    )
    m.post([w * 0.3, high + 0.055, -d * 0.2], 0.009, 0.02, STEEL, { sides: 5 })
  })
  for (const [x, z, turn, color] of [
    [w * 0.16, d * 0.14, 0.2, 0xb4b0a0],
    [w * 0.18, d * 0.15, 0.32, 0xc4c0b0],
  ] as const)
    m.at({ x, y: high + (turn > 0.3 ? 0.012 : 0), z, turn }, () => {
      m.box([0, 0, 0], [0.3, 0.012, 0.22], color, { soft: 0 })
      m.box([-0.06, 0.012, -0.04], [0.14, 0.001, 0.09], 0x56544e, { soft: 0 })
      for (let i = 0; i < 4; i += 1)
        m.box([0.08, 0.012, -0.07 + i * 0.04], [0.09, 0.001, 0.012], 0x6a685e, {
          soft: 0,
        })
    })
  // Coffee that has been cold for months, and an ashtray
  m.lathe(
    [-w * 0.02, high, d * 0.2],
    [
      [0.036, 0],
      [0.042, 0.09],
      [0.034, 0.088],
      [0, 0.07],
    ],
    (row) => (row === 2 ? 0x241812 : 0xb8b0a0),
    9,
  )
  m.with({ gloss: 0.9 }, () =>
    m.lathe(
      [-w * 0.1, high, d * 0.24],
      [
        [0.06, 0],
        [0.07, 0.03],
        [0.05, 0.028],
        [0, 0.012],
      ],
      ...([0x5a7a6c, 10] as const),
    ),
  )
  for (let i = 0; i < 3; i += 1)
    m.at({ x: -w * 0.1, y: high + 0.03, z: d * 0.24, turn: i * 1.3 }, () =>
      m.box([0.03, 0, 0], [0.05, 0.012, 0.012], 0xc8b898, { soft: 0 }),
    )
  // A lamp for reading, not lit
  m.with({ gloss: 0.8 }, () => {
    m.post([w * 0.42, high, d * 0.2], 0.07, 0.02, 0x2c4a40, { sides: 10 })
    m.rod(
      [
        [w * 0.42, high, d * 0.2],
        [w * 0.4, high + 0.22, d * 0.24],
        [w * 0.38, high + 0.28, d * 0.1],
      ],
      ...([0.011, 0x7a6a48, 5] as const),
    )
    m.lathe(
      [w * 0.38, high + 0.2, d * 0.08],
      [
        [0.09, 0],
        [0.035, 0.08],
        [0, 0.09],
      ],
      ...([0x2c5a4a, 9] as const),
    )
  })
}

/** Heavy and of brass still, but with a drawer that somebody has forced */
export const register: Make = ({ m }: Tools, w, d, seed) => {
  m.with({ layer: "planks" }, () => {
    m.box([0, 0, 0], [w * 0.94, 0.8, d * 0.94], 0x84604a, { soft: 0.02 })
    for (const side of [-1, 1])
      m.box([0, 0.12, side * d * 0.475], [w * 0.7, 0.5, 0.02], 0x9a7256, {
        soft: 0.01,
      })
    m.box([0, 0.8, 0], [w, 0.045, d], 0xa67e5a, { soft: 0.012 })
  })
  const y = 0.845
  const [brass, dark] = [0xc4933c, 0x7c5a26]
  m.with({ gloss: 1 }, () => {
    m.box([0, y, -0.02], [w * 0.62, 0.13, d * 0.56], dark, { soft: 0.02 })
    m.box([0, y + 0.13, -0.05], [w * 0.58, 0.13, d * 0.44], brass, {
      soft: 0.045,
    })
    m.box([0, y + 0.24, -0.13], [w * 0.52, 0.19, d * 0.2], brass, {
      soft: 0.04,
    })
    // Its back is cast in leaves, for the customers.
    for (let i = 0; i < 3; i += 1)
      m.ball(
        [(i - 1) * 0.16, y + 0.18, -d * 0.3],
        [0.055, 0.045, 0.014],
        ...([0xe0b45a, 8, 4] as const),
      )
    m.box([0, y + 0.07, -d * 0.305], [w * 0.5, 0.018, 0.012], 0xe0b45a, {
      soft: 0,
    })
    // The crank, on the side one sees
    m.rod(
      [
        [w * 0.3, y + 0.2, 0],
        [w * 0.38, y + 0.2, 0],
        [w * 0.38, y + 0.31, 0.06],
      ],
      ...([0.014, 0x9aa2ac, 6] as const),
    )
    m.ball([w * 0.38, y + 0.33, 0.07], [0.03, 0.03, 0.03], 0x6a2c28, 7, 5)
  })
  // What was to be paid, seen from both sides
  for (const z of [-0.236 * d - 0.03, -0.12 * d + 0.03])
    m.with({ glow: 0.8 }, () =>
      m.box([0, y + 0.32, z], [w * 0.4, 0.08, 0.03], 0xf4e8bc, { soft: 0 }),
    )
  for (let i = 0; i < 4; i += 1)
    m.box(
      [-0.12 + i * 0.08, y + 0.335, -0.236 * d - 0.046],
      [0.035, 0.05, 0.002],
      SOOT,
      {
        soft: 0,
      },
    )
  for (let i = 0; i < 12; i += 1)
    m.ball(
      [
        -0.15 + (i % 4) * 0.1,
        y + 0.245 - Math.floor(i / 4) * 0.045,
        0.07 + Math.floor(i / 4) * 0.055,
      ],
      ...([
        [0.026, 0.02, 0.024],
        i % 4 === 3 ? 0xa83c32 : 0xe4dcc8,
        6,
        4,
      ] as const),
    )
  // The drawer, out and empty but for what isn't worth anything
  m.box([0, y - 0.005, d * 0.34], [w * 0.52, 0.07, 0.22], 0x4c3624, {
    ...{ soft: 0.008, top: 0x1c1410 },
  })
  for (let i = 0; i < 5; i += 1)
    m.with({ gloss: 0.9 }, () =>
      m.post(
        [-0.16 + i * 0.08, y + 0.066, d * 0.34 + (mess(seed + i) - 0.5) * 0.12],
        ...([0.014, 0.006, i % 2 ? 0xa86a3c : 0xa8b0b8, { sides: 7 }] as const),
      ),
    )
  // The end of its roll of paper
  m.flap(
    [-0.05, y + 0.42, -0.1],
    [0.05, y + 0.42, -0.1],
    [0.03, y + 0.56, -0.02],
    0xd8d4c4,
  )
}

/** Coffee for whoever drives on through the night: a machine on a cupboard, and what goes in it */
export const coffeeCorner: Make = ({ m }: Tools, w, d, seed) => {
  const front = d / 2
  m.with({ layer: "planks" }, () => {
    m.box([0, 0, 0], [w, 0.84, d], 0x6e4c38, { soft: 0.02 })
    m.box([0, 0.84, 0], [w + 0.03, 0.05, d + 0.02], 0x94704e, { soft: 0.012 })
    m.box([0, 0.89, -front + 0.03], [w, 0.82, 0.04], 0x5a4030, { soft: 0.01 })
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
      m.box([x, 0.89, -0.14], [0.05, 0.82, d - 0.3], 0x6e4c38, { soft: 0.01 })
    for (const y of [1.33, 1.68])
      m.box([0, y, -0.14], [w, 0.035, d - 0.3], 0x7c5a42, { soft: 0.006 })
  })
  for (const [i, x] of [-w / 3, 0, w / 3].entries())
    m.at({ x: x - w / 6 + 0.02, z: front, turn: i === 2 ? -0.22 : 0 }, () => {
      m.with({ layer: "planks" }, () => {
        m.box([w / 6 - 0.02, 0.09, 0], [w / 3 - 0.05, 0.68, 0.03], 0x86624a, {
          soft: 0.01,
        })
        m.box(
          [w / 6 - 0.02, 0.18, 0.016],
          [w / 3 - 0.18, 0.5, 0.01],
          0x745240,
          {
            soft: 0,
          },
        )
      })
      m.ball(
        [w / 3 - 0.12, 0.5, 0.035],
        [0.022, 0.022, 0.02],
        PAINT.brass,
        6,
        4,
      )
    })
  // The machine: a dark box with a pot, whose one light still burns
  m.at({ x: -w * 0.2, y: 0.89, z: 0.02 }, () => {
    m.with({ gloss: 0.7 }, () => {
      m.box([0, 0, 0], [0.36, 0.05, 0.36], 0x2a2c34, { soft: 0.01 })
      m.box([0, 0.05, -0.13], [0.36, 0.28, 0.1], 0x3a3d46, { soft: 0.01 })
      m.box([0, 0.3, -0.02], [0.36, 0.11, 0.32], 0x8a929c, { soft: 0.02 })
    })
    m.with({ gloss: 1 }, () =>
      m.lathe(
        [0, 0.055, 0.04],
        [
          [0.09, 0],
          [0.11, 0.07],
          [0.06, 0.16],
          [0.065, 0.18],
          [0, 0.18],
        ],
        (row) => (row === 0 ? 0x2a1610 : 0x5c6c70),
        10,
      ),
    )
    m.with({ glow: 1.6 }, () =>
      m.box([0.12, 0.34, 0.141], [0.03, 0.02, 0.006], 0xff6a3a, { soft: 0 }),
    )
  })
  for (let i = 0; i < 3; i += 1)
    m.lathe(
      [w * 0.12 + i * 0.1, 0.89, 0.08 - i * 0.05],
      [
        [0.035, 0],
        [0.045, 0.2 - i * 0.05],
        [0, 0.2 - i * 0.05],
      ],
      ...([i === 1 ? 0xa83c32 : 0xc8c0ac, 8] as const),
    )
  // A sugar shaker, and a spoon in a glass
  m.with({ gloss: 0.9 }, () =>
    m.lathe(
      [w * 0.38, 0.89, 0.16],
      [
        [0.035, 0],
        [0.035, 0.1],
        [0.02, 0.13],
        [0, 0.13],
      ],
      (row) => (row === 0 ? 0xc8ccc8 : 0x8d95a5),
      8,
    ),
  )
  for (let x = -w / 2 + 0.14; x < w / 2 - 0.1; x += 0.13) {
    const own = seed + x * 19
    if (mess(own) > 0.3) tin(m, [x, 1.365, -0.1], pick(LABELS, own), 1.1)
    if (mess(own + 4) > 0.6)
      packet(m, [x, 1.715, -0.12], pick(LABELS, own + 1), own)
  }
}

/** What is there, by what it is on the map */
export const IN_SHOP = {
  ...{ fridge: coldCase, shelf: gondola, shopCounter: shopDesk },
  ...{ till: register, cupboard: coffeeCorner },
} as const

/** Something that hangs on a wall, seen from its front, by the middle of its foot */
type Hung = Readonly<{ tools: Tools; far: number }>

const frame = (
  m: Mason,
  [x, y]: readonly [number, number],
  [wide, high]: readonly [number, number],
  color: number,
  edge = 0x4c3a2c,
) => {
  m.box([x, y, 0.012], [wide, high, 0.024], edge, { soft: 0.006 })
  m.box([x, y + 0.025, 0.026], [wide - 0.05, high - 0.05, 0.004], color, {
    soft: 0,
  })
}

/** Behind the counter: smokes, a radio, keys, a fish, and a clock that has stopped */
const behindCounter = ({ tools: { m, sign }, far }: Hung) => {
  // Two boards of bottles and what helps against a headache
  for (const [row, y] of [1.12, 1.5].entries()) {
    m.with({ layer: "planks", house: far }, () => {
      m.box([3.1, y, 0.12], [2.2, 0.035, 0.24], 0x7c5a42, { soft: 0.006 })
      for (const x of [2.15, 4.05])
        m.box([x, y - 0.1, 0.06], [0.04, 0.1, 0.12], 0x5a4030, { soft: 0 })
    })
    m.with({ house: far }, () => {
      for (let x = 2.12; x < 4.1; x += 0.13) {
        const own = row * 23 + x * 11
        if (mess(own) < 0.3) continue
        ware(m, [x, y + 0.035, 0.13], own, row === 0 ? 3 : 1)
      }
    })
  }
  // Smokes, in a rack of small doors, most of them open
  m.with({ house: far }, () => {
    m.box([1.4, 1.1, 0.05], [0.9, 0.72, 0.1], 0x54402f, { soft: 0.01 })
    for (let row = 0; row < 4; row += 1)
      for (let i = 0; i < 7; i += 1) {
        const own = row * 7 + i
        const isGone = mess(own + 3) < 0.4
        m.box(
          [1.05 + i * 0.117, 1.13 + row * 0.17, 0.1],
          [0.095, 0.13, isGone ? 0.004 : 0.03],
          ...([
            isGone ? SOOT : pick(LABELS, Math.floor(i / 2) + row * 3),
            { soft: 0 },
          ] as const),
        )
        if (!isGone)
          m.box(
            [1.05 + i * 0.117, 1.2 + row * 0.17, 0.117],
            ...([[0.094, 0.03, 0.003], 0xd8d0bc, { soft: 0 }] as const),
          )
      }
    // A clock, at ten past three
    m.at({ x: 4.7, y: 1.95, z: 0.02 }, () => {
      m.ball([0, 0, 0], [0.2, 0.2, 0.04], 0x3a3d46, 16, 4)
      m.ball([0, 0, 0.014], [0.175, 0.175, 0.034], 0xd8d4c0, 16, 4)
      for (const [way, long] of [
        [Math.PI / 2 + 0.1, 0.08],
        [Math.PI / 3, 0.13],
      ])
        m.rod(
          [
            [0, 0, 0.058],
            [Math.sin(way) * long, Math.cos(way) * long, 0.058],
          ],
          ...([0.013, SOOT, 4] as const),
        )
    })
    // The biggest that was ever caught here, on a board
    m.with({ layer: "planks" }, () =>
      m.ball([3.05, 2.18, 0.01], [0.48, 0.17, 0.03], 0x5e412c, 16, 4),
    )
    m.with({ gloss: 0.3 }, () => {
      m.ball([3.02, 2.18, 0.05], [0.3, 0.09, 0.05], 0x5c7468, 12, 6)
      m.ball([2.98, 2.15, 0.066], [0.24, 0.05, 0.042], 0xb09a80, 10, 5)
      m.flap(
        [3.27, 2.18, 0.05],
        [3.44, 2.09, 0.05],
        [3.44, 2.28, 0.05],
        0x4a6056,
      )
      m.flap(
        [2.94, 2.25, 0.05],
        [3.14, 2.25, 0.05],
        [3.08, 2.33, 0.05],
        0x4a6056,
      )
      m.ball([2.8, 2.2, 0.092], [0.016, 0.016, 0.01], SOOT, 6, 4)
    })
  })
  // A map of the forest, with pins and a thread between them
  m.with({ house: far }, () => {
    frame(m, [5.75, 1.2], [1.05, 0.8], 0xb4ac84)
    for (let i = 0; i < 7; i += 1)
      m.ball(
        [5.42 + mess(i) * 0.66, 1.34 + mess(i + 4) * 0.5, 0.03],
        [0.07 + mess(i + 2) * 0.09, 0.05 + mess(i + 6) * 0.05, 0.004],
        ...([i % 3 ? 0x7c8a5c : 0x7a98a0, 9, 3] as const),
      )
    const pins: readonly Vec[] = [
      [5.42, 1.42, 0.045],
      [5.66, 1.72, 0.045],
      [5.85, 1.5, 0.045],
      [6.08, 1.8, 0.045],
    ]
    m.rod(pins, 0.005, 0x9a2c28, 3)
    for (const pin of pins) m.ball(pin, [0.018, 0.018, 0.018], 0xb83a30, 6, 4)
  })
  sign(
    {
      ...{ text: both("NO CREDIT|DON'T ASK", "NO SE FÍA|NI PREGUNTE") },
      ...{ ink: "#3a2c28", board: "#cfc6a6", font: "plain", glow: 0.12 },
    },
    ...([[1.4, 2.05, 0.03], [0.72, 0.34], { house: far }] as const),
  )
}

/** Over the fridges, and between them */
const overFridges = ({ tools: { m, sign }, far }: Hung) => {
  sign(
    {
      ...{ text: both("COLD DRINKS", "BEBIDAS FRÍAS"), ink: "#e8f0ee" },
      ...{ board: "#2f5f84", font: "wide", glow: 0.25 },
    },
    ...([[2.6, 2.2, 0.03], [1.9, 0.34], { house: far }] as const),
  )
  m.with({ house: far }, () => {
    // Posters whose sun has gone
    for (const [x, y, sky, land] of [
      [4.6, 1.98, 0xa87850, 0x3c5648],
      [7.95, 1.9, 0x6a8494, 0x54483c],
    ]) {
      frame(m, [x, y], [0.5, 0.58], sky, 0xa8a088)
      m.patch(
        [
          [x - 0.22, y + 0.03, 0.036],
          [x + 0.22, y + 0.03, 0.036],
          [x + 0.22, y + 0.24, 0.036],
          [x - 0.22, y + 0.17, 0.036],
        ],
        land,
      )
      m.ball([x + 0.07, y + 0.38, 0.03], [0.06, 0.06, 0.006], 0xd8b878, 10, 3)
      // One corner hangs down.
      m.flap(
        [x + 0.08, y + 0.56, 0.036],
        [x + 0.25, y + 0.42, 0.036],
        [x + 0.12, y + 0.42, 0.1],
        0xb8b098,
      )
    }
    // Where the damp has come through
    m.with({ layer: "worn", gloss: 0 }, () => {
      for (const [x, wide, long] of [
        [0.9, 0.5, 0.7],
        [5.6, 0.7, 0.55],
        [8.5, 0.4, 0.8],
      ])
        m.patch(
          [
            [x - wide * 0.6, 2.66 - long, 0.01],
            [x + wide * 0.4, 2.66 - long, 0.01],
            [x + wide, 2.66, 0.01],
            [x - wide, 2.66, 0.01],
          ],
          ...([0x8a7c5c, undefined, undefined, [1, 1, 0.45, 0.45]] as const),
        )
    })
  })
}

/** Flat things on its floor: a mat, tracks, what fell from a shelf, and where somebody ran */
const onFloor = (m: Mason) => {
  const [y, mat] = [0.016, 0x34362f]
  m.lying([4, y, 7.25], [1.7, 0.72], mat)
  for (let i = 0; i < 8; i += 1)
    m.lying([3.3 + i * 0.2, y + 0.003, 7.25], [0.04, 0.62], 0x23251f)
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (const [x, z, wide, deep, color] of [
      [4, 5.9, 1, 1, 0x988c74],
      [4.6, 4.5, 1.1, 0.8, 0x988c74],
      [6.4, 1.55, 1.2, 0.5, 0x8c9488],
      [7.4, 3.5, 0.6, 0.9, 0x988c74],
      [2.2, 1.6, 0.9, 0.4, 0x8c9488],
    ])
      m.patch(
        [
          [x - wide, y, z + deep],
          [x + wide, y, z + deep],
          [x + wide, y, z - deep],
          [x - wide, y, z - deep],
        ],
        ...([color, undefined, undefined, [0.95, 0.6, 0.95, 0.62]] as const),
      )
  })
  // Water that has run out from under a fridge, with its light in it
  m.with({ gloss: 1 }, () => {
    const all = Array.from({ length: 14 }, (_, i): Vec => {
      const way = (i / 14) * Math.PI * 2
      const far = 0.8 + mess(i * 3) * 0.35
      return [
        6.35 + Math.cos(way) * 0.36 * far,
        y + 0.004,
        1.42 - Math.sin(way) * 0.16 * far,
      ]
    })
    all.forEach((each, i) =>
      m.patch(
        [
          [6.35, y + 0.004, 1.42],
          each,
          all[(i + 1) % 14],
          [6.35, y + 0.004, 1.42],
        ],
        0x39484c,
      ),
    )
  })
  // Tins that have rolled, and paper
  for (const [x, z, turn, color] of [
    [6.95, 2.95, 0.4, LABELS[0]],
    [6.75, 3.35, 1.7, LABELS[2]],
    [2.45, 3.55, 0.9, LABELS[1]],
  ])
    m.at({ x, z, turn }, () =>
      m.with({ gloss: 0.5 }, () => {
        m.rod(
          [
            [-0.06, 0.05, 0],
            [0.06, 0.05, 0],
          ],
          ...([0.05, 0x9aa0a8, 8] as const),
        )
        m.rod(
          [
            [-0.04, 0.05, 0],
            [0.04, 0.05, 0],
          ],
          ...([0.052, color, 8] as const),
        )
      }),
    )
  for (let i = 0; i < 9; i += 1)
    m.lying(
      [3.1 + mess(i) * 4.2, y + 0.006, 3.2 + mess(i + 5) * 3.6],
      [0.1 + mess(i + 2) * 0.1, 0.09 + mess(i + 3) * 0.05],
      ...([pick([0xb4ae9c, 0xa89c7c, 0x9a4a40], i), mess(i + 8) * 4] as const),
    )
}

/** How far within the edge of a house its walls are seen: see houses.ts. */
const THICK = 0.262

/** All that is on the walls and on the floor of the shop. `far` is the part of its far walls. */
export const dressShop = (tools: Tools, station: Piece, far: number) => {
  const { m } = tools
  const { x, y: z, depth } = station
  m.at({ x: x + THICK, z: z + depth, turn: 1 }, () =>
    behindCounter({ tools, far }),
  )
  m.at({ x, z: z + THICK }, () => overFridges({ tools, far }))
  // A rail along the lower part of the wall, where it isn't hidden
  m.at({ x: x + THICK, z: z + depth, turn: 1 }, () =>
    upright(m, far, [0.9, 1], (y, high) =>
      m.box([3.8, y, 0.01], [7, high, 0.03], 0x54687c, { soft: 0 }),
    ),
  )
  m.at({ x, z }, () => onFloor(m))
}
