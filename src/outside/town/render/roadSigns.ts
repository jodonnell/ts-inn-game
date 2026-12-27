import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import type { Mason, Vec } from "./mason"
import { weeds } from "./scrapyard"
import type { Make } from "./streetThings"

/*
 * The two big signs of the station, that have stood in the rain for thirty years: what gas costs,
 * at the road, and what somebody should have stopped for, on planks behind.
 */

const both = (en: string, es: string) => ({ en, es })
const [RUST, SOOT, PAPER] = [0x7a4022, 0x17171c, 0xb8ac90]
const FROST = 0xbfe4ff

/** What has run down from a screw, on something that looks to the south at `z` */
const run = (m: Mason, [x, y, z]: Vec, long: number, wide = 0.05) =>
  m.with({ layer: "worn", gloss: 0 }, () =>
    m.patch(
      [
        [x - wide, y - long, z],
        [x + wide, y - long, z],
        [x + wide, y, z],
        [x - wide, y, z],
      ],
      RUST,
      undefined,
      undefined,
      [0.95, 0.95, 0.3, 0.3],
    ),
  )

/** What it costs, if there were any: letters in rails, and a tube behind them that is dying */
export const priceSign: Make = ({ m, sign, shine }: Tools, w, _d, seed) => {
  const wide = w + 0.5
  const [foot, top] = [1.3, 3.2]
  for (const x of [-0.7, 0.7]) {
    m.post([x, 0, 0], 0.2, 0.14, 0x7c7870, { sides: 9, top: 0.17 })
    m.with({ gloss: 0.5 }, () => {
      m.box([x, 0.1, 0], [0.14, 3.05, 0.14], 0x7b838f, { soft: 0.02 })
      m.box([x, 0.12, 0], [0.24, 0.03, 0.24], 0x5c626c, { soft: 0.006 })
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [1, -1],
      ])
        m.post([x + a * 0.09, 0.15, b * 0.09], 0.018, 0.035, 0x90959c, {
          sides: 6,
        })
    })
    run(m, [x, 0.7, 0.074], 0.5, 0.06)
    run(m, [x, 1.3, 0.074], 0.3, 0.05)
  }
  // A notice on a post, and staples of all those before it
  m.at({ x: -0.7, y: 0.72, z: 0.075 }, () => {
    m.box([0, 0, 0], [0.2, 0.27, 0.006], PAPER, { soft: 0 })
    m.box([0, 0.13, 0.004], [0.12, 0.09, 0.004], 0x4a4844, { soft: 0 })
    for (const y of [0.04, 0.075])
      m.box([0, y, 0.004], [0.14, 0.012, 0.004], 0x5c5850, { soft: 0 })
  })
  m.with({ gloss: 0.5 }, () => {
    m.box([0, foot, 0], [wide, top - foot, 0.24], 0x2b5f94, { soft: 0.05 })
    // A frame of pipe about it
    const [x, z] = [wide / 2 + 0.01, 0.1]
    m.rod(
      [
        [-x, foot, z],
        [x, foot, z],
        [x, top, z],
        [-x, top, z],
        [-x, foot, z],
      ],
      ...([0.035, 0xa8aeb6, 6] as const),
    )
  })
  sign(
    {
      ...{ text: both("LAST GAS", "ÚLTIMA GASOLINA"), ink: "#ffffff" },
      ...{ board: "#c43a34", font: "wide", glow: 0.3 },
    },
    ...([
      [0, 2.8, 0.15],
      [w + 0.3, 0.56],
    ] as const),
  )
  sign(
    {
      text: both(
        "REGULAR  1.09|DIESEL  .97|ICE  FREE",
        "NORMAL  1.09|GASÓLEO  .97|HIELO  GRATIS",
      ),
      ...{ ink: "#23262e", board: "#eef2f4", font: "plain", glow: 0.2 },
    },
    ...([
      [0, 1.92, 0.15],
      [w + 0.2, 1.06],
    ] as const),
  )
  // The rails for its letters, and where the sheet before the tube has split
  m.with({ gloss: 0.6 }, () => {
    for (const y of [1.385, 1.745, 2.095, 2.445])
      m.box([0, y, 0.16], [w + 0.22, 0.02, 0.02], 0x848c98, { soft: 0 })
  })
  const crack: readonly Vec[] = [
    [w * 0.56, 1.72, 0.162],
    [w * 0.5, 1.62, 0.162],
    [w * 0.53, 1.52, 0.162],
    [w * 0.45, 1.4, 0.162],
  ]
  m.rod(crack, 0.008, SOOT, 3)
  for (const [x, long] of [
    [-0.98, 0.42],
    [0.98, 0.3],
  ])
    run(m, [x, 2.5, 0.166], long, 0.035)
  // A hood over it all, with a nest, and one lamp on an arm that still burns
  m.with({ gloss: 0.4 }, () =>
    m.box([0, top, 0.03], [wide + 0.12, 0.05, 0.36], 0x474c56, { soft: 0.015 }),
  )
  for (let i = 0; i < 14; i += 1) {
    const way = mess(seed + i) * Math.PI * 2
    m.rod(
      [
        [0.7 + Math.cos(way) * 0.15, top + 0.07, Math.sin(way) * 0.12],
        [
          0.7 + Math.cos(way + 1.3) * 0.15,
          top + 0.08 + mess(seed + i + 3) * 0.06,
          Math.sin(way + 1.3) * 0.12,
        ],
      ],
      ...([0.012, mixed(0x6a5438, 0x3e3024, mess(seed + i + 7)), 3] as const),
    )
  }
  shine([0, 1.6, 0.8], FROST, 1.3, 5.5)
  weeds(m, [-0.88, 0, 0.12], 0.4, seed)
  weeds(m, [0.72, 0, 0.2], 0.3, seed + 5)
  weeds(m, [0.1, 0, -0.1], 0.24, seed + 9)
}

/** What was once worth stopping for, and has hung there in the sun since. */
const BOARDS = [
  {
    text: both("REAL PIE|2 MILES BACK", "PASTEL DE VERDAD|HACE 3 KM"),
    ...{ ink: "#8a5a4a", board: "#cfc2a4" },
  },
  {
    text: both("SMILE!|YOU'RE ALMOST THERE", "¡SONRÍA!|YA CASI HA LLEGADO"),
    ...{ ink: "#5a6f80", board: "#c2c4b4" },
  },
] as const

export const billboard: Make = ({ m, sign, shine }: Tools, w, d, seed) => {
  const thick = Math.min(d, 0.22)
  const face = thick / 2
  const [foot, high] = [1.5, 2.3]
  const posts = [-w * 0.42, -w * 0.14, w * 0.14, w * 0.42]
  m.with({ layer: "planks" }, () => {
    for (const x of posts) {
      const color = mixed(0x5a4636, 0x3c3028, mess(seed + x))
      m.box([x, 0, -0.05], [0.16, foot + 0.1, 0.16], color, { soft: 0.02 })
    }
    // Braced crosswise between them
    for (const [from, to] of [
      [0, 1],
      [3, 2],
    ])
      m.rod(
        [
          [posts[from], 0.12, 0.05],
          [posts[to], foot - 0.05, 0.05],
        ],
        ...([0.045, 0x4c3c30, 4] as const),
      )
    // Boards of its own lengths
    for (let row = 0; row < 8; row += 1) {
      const own = mess(seed + row * 3)
      m.box(
        [(own - 0.5) * 0.09, foot + (row * high) / 8, 0],
        [w - 0.04, high / 8 - 0.015, thick],
        mixed(0x85795e, 0x5e5444, own),
        { soft: 0.01 },
      )
    }
    // Something to stand on, for him who pastes
    m.box([0, foot - 0.09, face + 0.05], [w * 0.96, 0.04, 0.16], 0x5e5040, {
      soft: 0.008,
    })
  })
  sign(
    { ...BOARDS[Math.round(seed) % 2], font: "grand", rim: "#a89a78" },
    ...([
      [0, 2.66, face + 0.02],
      [w - 0.3, 2],
    ] as const),
  )
  // Paper that comes off, and what was pasted there before
  const at = face + 0.03
  const [left, right, up, low] = [-w / 2 + 0.17, w / 2 - 0.17, 3.64, 1.68]
  const torn = (corners: readonly [Vec, Vec, Vec, Vec], color: number) =>
    m.with({ layer: "worn", gloss: 0 }, () =>
      m.patch(corners, color, undefined, undefined, [0.75, 0.55, 0.2, 0.1]),
    )
  torn(
    [
      [left, up - 0.62, at],
      [left + 0.7, up - 0.3, at],
      [left + 1, up, at],
      [left, up, at],
    ],
    0x5c7886,
  )
  torn(
    [
      [right - 0.95, low, at],
      [right, low, at],
      [right, low + 0.7, at],
      [right - 0.4, low + 0.24, at],
    ],
    0x74694f,
  )
  m.patch(
    [
      [left + 0.45, up - 0.36, at + 0.01],
      [left + 0.72, up - 0.62, at + 0.12],
      [left + 1.02, up - 0.3, at + 0.1],
      [left + 0.86, up - 0.1, at + 0.01],
    ],
    0xc8bda0,
  )
  // Beside what is written, for that to be read
  for (const [i, x] of [
    left + 0.1,
    left + 0.3,
    right - 0.06,
    right - 0.2,
  ].entries())
    run(m, [x, up - 0.1, at + 0.004], 0.6 + mess(seed + i) * 0.9, 0.05)
  // Three lamps on necks, of which one burns
  for (const [i, x] of [-w * 0.3, 0, w * 0.26].entries()) {
    m.rod(
      [
        [x, foot + high, 0],
        [x, foot + high + 0.18, 0.12],
        [x, foot + high + 0.14, 0.3],
      ],
      ...([0.02, 0x3a3c42, 5] as const),
    )
    m.lathe(
      [x, foot + high + 0.02, 0.32],
      [
        [0.12, 0],
        [0.05, 0.12],
        [0, 0.13],
      ],
      ...([i === 1 ? RUST : 0x4c5a50, 9] as const),
    )
    if (i !== 2) continue
    m.with({ glow: 1.6, channel: "dying" }, () =>
      m.ball([x, foot + high + 0.01, 0.32], [0.06, 0.05, 0.06], 0xffe8c0, 7, 4),
    )
    shine([x, 1.7, 0.8], 0xffe0b0, 0.8, 3.6, { channel: "dying" })
  }
  weeds(m, [posts[0], 0, 0.1], 0.5, seed)
  weeds(m, [posts[2], 0, 0.08], 0.4, seed + 4)
  m.with({ gloss: 0 }, () =>
    m.box([posts[1], 0.8, 0.05], [0.2, 0.24, 0.02], PAINT.cream, { soft: 0 }),
  )
}
