import type { Opening, Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { CHROME } from "./carParts"
import {
  between,
  type Span,
  spansOf,
  streak,
  upright,
  type Wall,
} from "./dinerWalls"
import type { Mason, Vec } from "./mason"
import { CUT } from "./material"
import type { Written } from "./signs"

/*
 * The two walls of the station that are seen: boards that were painted white once, what is for
 * sale behind its windows, and what gathers on the wall of a garage in thirty years.
 */

const [BOARD, SEAM, RED, BLUE] = [0xd0d2ca, 0x6c747a, 0xa8322a, 0x2f5f94]
const [RUST, SOOT, IRON] = [0x7c4426, 0x2a2a30, 0x4a4e58]
const both = (en: string, es: string) => ({ en, es })

/** Boards, one over the next, and where their paint has come off. */
const boards = ({ tools: { m }, part, long, doors, windows }: Wall) => {
  const spans = between(long, [...doors, ...windows])
  for (const [from, to] of spans) {
    const middle = (from + to) / 2
    for (let up = 0.46; up < 2.2; up += 0.19) {
      const own = mess(up * 31 + from)
      upright(m, part, [up, up + 0.185], (y, high) =>
        m.box(
          [middle, y, 0.008],
          [to - from, high, 0.028],
          mixed(BOARD, own > 0.8 ? 0x969c9c : 0xb4bab8, own),
          { soft: 0 },
        ),
      )
      m.with({ house: up > CUT ? part : 0 }, () =>
        m.box([middle, up, 0.012], [to - from, 0.014, 0.034], SEAM, {
          soft: 0,
        }),
      )
      // Bare wood, grey by now
      const many = Math.ceil((to - from) * 0.9)
      for (let i = 0; i < many; i += 1) {
        const seed = up * 17 + from * 3 + i
        if (mess(seed) < 0.8 || Math.abs(up + 0.09 - CUT) < 0.12) continue
        const wide = Math.min((to - from) * 0.4, 0.12 + mess(seed + 1) * 0.4)
        const at = from + wide / 2 + mess(seed + 2) * (to - from - wide)
        m.with({ layer: "planks", house: up > CUT ? part : 0 }, () =>
          m.box(
            [at, up + 0.03 + mess(seed + 3) * 0.05, 0.02],
            [wide, 0.05 + mess(seed + 4) * 0.06, 0.012],
            mixed(0x94806a, 0x787066, mess(seed + 5)),
            { soft: 0 },
          ),
        )
      }
    }
    // A stripe of red and one of blue, all about it
    m.with({ gloss: 0.4, house: part }, () => {
      m.box([middle, 1.02, 0.02], [to - from, 0.13, 0.036], RED, { soft: 0 })
      m.box([middle, 0.965, 0.02], [to - from, 0.035, 0.036], BLUE, {
        soft: 0,
      })
    })
    // Splashes and exhaust along its foot
    m.with({ layer: "worn", gloss: 0 }, () => {
      for (const [low, high, color, worn] of [
        [0.02, 0.62, 0x4c4238, 0.5],
        [0.46, 0.94, 0x8a7e6c, 0.72],
      ] as const)
        m.patch(
          [
            [from, low, 0.075],
            [to, low, 0.075],
            [to, high, 0.075],
            [from, high, 0.075],
          ],
          ...([color, undefined, undefined, [worn, worn, 1, 1]] as const),
        )
    })
    if (to - from > 0.7)
      for (const [by, low, high] of [
        [0.16, 1.3, 2.18],
        [0.86, 1.1, 2.18],
      ])
        streak(
          { m, part },
          from + (to - from) * by,
          ...([
            [low, high],
            0.16,
            mess(from + by) > 0.5 ? RUST : SOOT,
          ] as const),
        )
  }
}

/** What is for sale stands behind the glass, on boards, before a wall that is greenish by night. */
const goods = (
  { tools: { m, sign }, part }: Wall,
  [from, to]: Span,
  number: number,
) => {
  const [l, r] = [from + 0.07, to - 0.07]
  const flat = (
    [x0, x1]: Span,
    [y0, y1]: Span,
    color: number,
    glow = 0.34,
    z = 0.05,
  ) =>
    upright(m, part, [y0, y1], (y, high) =>
      m.with({ glow, gloss: 0 }, () =>
        m.patch(
          [
            [x0, y, z],
            [x1, y, z],
            [x1, y + high, z],
            [x0, y + high, z],
          ],
          color,
        ),
      ),
    )
  // The wall behind it, darker the further down
  for (const [low, high, color, glow] of [
    [0.47, 0.8, 0x6c7a52, 0.34],
    [0.8, 1.3, 0x93a868, 0.44],
    [1.3, 1.75, 0xb8d084, 0.56],
    [1.75, 2.03, 0xd8eca8, 0.72],
  ] as const)
    flat([l, r], [low, high], color, glow, 0.03)
  // A tube over all of it
  flat([l + 0.2, r - 0.3], [1.9, 1.935], 0xf4ffd8, 1.5, 0.042)
  const colors = [0xb03a2c, 0xd2a02e, 0x2f6a94, 0xe2dcc4, 0x3f7a4c, 0x7a3a5c]
  for (const [row, low] of [0.52, 0.97, 1.4].entries()) {
    flat([l, r], [low - 0.035, low], 0x3e3a30, 0.22, 0.044)
    let x = l + 0.05
    for (let i = 0; x < r - 0.1; i += 1) {
      const own = number * 50 + row * 17 + i
      const kind = Math.floor(mess(own) * 4)
      const color = mixed(colors[Math.floor(mess(own + 2) * 6)], 0x20241c, 0.2)
      const wide = [0.09, 0.15, 0.07, 0.12][kind]
      const high = [0.13, 0.24, 0.22, 0.17][kind] + mess(own + 4) * 0.05
      // Some of it was sold, and nothing came after it.
      if (mess(own + 7) > 0.16) {
        flat([x, x + wide], [low, low + high], color, 0.3)
        if (kind === 2)
          flat(
            [x + wide * 0.3, x + wide * 0.7],
            [low + high, low + high + 0.06],
            ...([0xd8d4c0, 0.32] as const),
          )
        else
          flat(
            [x + 0.012, x + wide - 0.012],
            [low + high * 0.35, low + high * 0.62],
            ...([mixed(color, 0xf4ecd0, 0.7), 0.36, 0.053] as const),
          )
      }
      x += wide + 0.02 + mess(own + 5) * 0.05
    }
  }
  // Lures on a string, and a card of them
  m.with({ house: part, glow: 0.4 }, () => {
    for (let i = 0; i < 6; i += 1) {
      const x = l + 0.22 + i * 0.11
      const low = 1.72 + mess(i + number) * 0.06
      m.box([x, low + 0.05, 0.054], [0.006, 0.14, 0.004], 0x30342a, {
        soft: 0,
      })
      m.ball([x, low + 0.02, 0.06], [0.022, 0.042, 0.012], colors[i], 6, 4)
    }
  })
  // The night in the glass, across it
  m.with({ house: part, glow: 0.7 }, () => {
    for (const [at, w] of [
      [0.12, 0.05],
      [0.2, 0.022],
      [0.6, 0.04],
    ] as const) {
      const x = from + (to - from) * at
      m.patch(
        [
          [x, 1.15, 0.066],
          [x + w, 1.15, 0.066],
          [x + w + 0.28, 1.7, 0.066],
          [x + 0.28, 1.7, 0.066],
        ],
        0xe4f4c0,
      )
    }
  })
  // Dirt in its corners, that nobody gets out any more
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (const [a, b] of [
      [l, l + 0.3],
      [r, r - 0.34],
    ])
      m.patch(
        a < b
          ? [
              [a, 0.47, 0.07],
              [b, 0.47, 0.07],
              [a, 0.86, 0.07],
              [a, 0.86, 0.07],
            ]
          : [
              [b, 0.47, 0.07],
              [a, 0.47, 0.07],
              [a, 0.86, 0.07],
              [a, 0.86, 0.07],
            ],
        ...([0x3c3a2c, undefined, undefined] as const),
        a < b ? [0.2, 1, 1, 1] : [1, 0.2, 1, 1],
      )
  })
  // What is taped to the glass
  const notes: readonly (readonly [Written, string, number])[] = [
    [both("MISSING|SINCE MAY", "SE BUSCA|DESDE MAYO"), "#3a3430", 0.78],
    [both("LIVE WORMS|50c", "LOMBRICES|50c"), "#7a2a24", 0.3],
  ]
  const note = notes[number]
  if (!note) return
  const x = from + (to - from) * note[2]
  sign(
    {
      ...{ text: note[0], ink: note[1], board: "#e4e2c8" },
      ...{ font: "plain", glow: 0.45, round: 0.02 },
    },
    ...([[x, 1.5, 0.08], [0.5, 0.34], { house: part }] as const),
  )
}

/** A lamp on a bent neck, over what is written there */
const overSign = (
  { tools: { m, shine }, part }: Wall,
  x: number,
  color: number,
) => {
  m.with({ house: part, gloss: 0.7 }, () => {
    m.rod(
      [
        [x, 2.92, 0.04],
        [x, 3.06, 0.2],
        [x, 3, 0.42],
        [x, 2.9, 0.46],
      ],
      ...([0.018, IRON, 5] as const),
    )
    m.lathe(
      [x, 2.78, 0.46],
      [
        [0.13, 0],
        [0.1, 0.07],
        [0.03, 0.13],
      ],
      ...([0x3c5a50, 10] as const),
    )
  })
  m.with({ house: part, glow: 1.6 }, () =>
    m.ball([x, 2.78, 0.46], [0.05, 0.04, 0.05], color, 7, 4),
  )
  shine([x, 2.6, 0.5], color, 0.45, 0)
}

const ring = (
  m: Mason,
  [x, y, z]: Vec,
  far: number,
  thick: number,
  color: number,
) =>
  m.rod(
    Array.from({ length: 15 }, (_, i): Vec => {
      const way = (i / 14) * Math.PI * 2
      return [x + Math.sin(way) * far, y + Math.cos(way) * far, z]
    }),
    ...([thick, color, 5] as const),
  )

/** For the tyres: its dial still works, and its hose doesn't. */
const air = ({ tools: { m }, part }: Wall, x: number) => {
  m.with({ house: part, gloss: 0.7 }, () => {
    m.box([x, 1.0, 0.09], [0.36, 0.62, 0.16], 0xa8322a, { soft: 0.04 })
    m.post([x, 1.62, 0.09], 0.09, 0.03, CHROME, { sides: 10 })
    ring(m, [x, 1.4, 0.175], 0.115, 0.014, CHROME)
    m.rod(
      [
        [x + 0.18, 1.12, 0.12],
        [x + 0.3, 1.02, 0.14],
        [x + 0.36, CUT + 0.02, 0.14],
      ],
      ...([0.02, 0x1c1c20, 5] as const),
    )
  })
  m.with({ house: part, glow: 0.45 }, () =>
    m.lathe(
      [x, 1.29, 0.176],
      [
        [0.1, 0],
        [0.1, 0.22],
      ],
      ...([0xe0e4cc, 3] as const),
    ),
  )
  for (const far of [0.13, 0.17])
    m.with({ gloss: 0.4 }, () =>
      ring(m, [x + 0.36, 0.7, 0.11], far, 0.02, 0x1c1c20),
    )
}

/** It hangs beside its hook, and nobody is there. */
const phone = ({ tools: { m, shine }, part }: Wall, x: number) => {
  m.with({ house: part }, () => {
    m.with({ gloss: 0.6 }, () => {
      m.box([x, 1.0, 0.03], [0.5, 1.0, 0.05], 0x64707c, { soft: 0.015 })
      for (const side of [-0.25, 0.25])
        m.box([x + side, 1.12, 0.15], [0.025, 0.88, 0.24], 0x7c8894, {
          soft: 0.01,
        })
      m.box([x, 2, 0.16], [0.54, 0.05, 0.28], 0x7c8894, { soft: 0.015 })
      m.box([x, 1.18, 0.11], [0.26, 0.5, 0.12], 0x17181c, { soft: 0.025 })
      m.box([x - 0.02, 1.02, 0.14], [0.4, 0.03, 0.2], 0x7c8894, { soft: 0 })
    })
    ring(m, [x + 0.03, 1.42, 0.178], 0.055, 0.012, CHROME)
    for (let i = 0; i < 3; i += 1)
      m.box([x - 0.06 + i * 0.05, 1.6, 0.172], [0.03, 0.012, 0.006], CHROME, {
        soft: 0,
      })
    m.box([x + 0.06, 1.24, 0.172], [0.06, 0.07, 0.006], CHROME, { soft: 0 })
    // What is left of a book of numbers
    m.box([x - 0.08, 1.05, 0.2], [0.17, 0.05, 0.12], 0xd8c884, { soft: 0.01 })
    m.with({ glow: 1.1 }, () =>
      m.box([x, 1.97, 0.18], [0.36, 0.03, 0.12], 0xe8f4ff, { soft: 0 }),
    )
  })
  upright(m, part, [0.52, 1.36], (y, high) =>
    m.box([x - 0.17, y, 0.22], [0.012, high, 0.012], 0x8a929c, { soft: 0 }),
  )
  m.with({ gloss: 0.8 }, () => {
    m.box([x - 0.17, 0.36, 0.22], [0.045, 0.2, 0.045], 0x17181c, {
      soft: 0.015,
    })
    for (const up of [0.34, 0.52])
      m.box([x - 0.17, up, 0.235], [0.07, 0.05, 0.07], 0x17181c, {
        soft: 0.02,
      })
  })
  shine([x, 1.7, 0.5], 0xd4e8ff, 0.5, 1.6)
}

/** Bottles of gas behind a grating, with a lock on it */
const cage = ({ tools: { m }, part }: Wall, x: number) => {
  const [wide, high] = [1.1, 1.5]
  m.box([x, 0.06, 0.02], [wide, 0.5, 0.02], SOOT, { soft: 0 })
  m.with({ gloss: 0.6 }, () => {
    for (let i = 0; i < 4; i += 1) {
      const at = x - 0.39 + i * 0.26
      if (i === 2) continue
      m.lathe(
        [at, 0.1, 0.17],
        [
          [0.1, 0],
          [0.115, 0.05],
          [0.115, 0.4],
          [0.06, 0.52],
          [0.03, 0.56],
          [0, 0.56],
        ],
        ...([i === 1 ? 0x9aa29a : 0xc8ccc8, 11] as const),
      )
      m.with({ gloss: 0 }, () =>
        m.post([at, 0.28, 0.17], 0.118, 0.07, i === 1 ? BLUE : RED, {
          sides: 11,
        }),
      )
    }
    for (let i = 0; i < 12; i += 1)
      upright(m, part, [0.06, high], (y, tall) =>
        m.box(
          [x - wide / 2 + (i / 11) * wide, y, 0.31],
          ...([[0.016, tall, 0.016], IRON, { soft: 0 }] as const),
        ),
      )
    for (const up of [0.06, 0.5, 0.98, high])
      m.with({ house: up > CUT ? part : 0 }, () => {
        m.box([x, up, 0.31], [wide + 0.03, 0.03, 0.03], IRON, { soft: 0 })
        for (const side of [-1, 1])
          m.box(
            [x + (side * wide) / 2, up, 0.17],
            ...([[0.025, 0.03, 0.29], IRON, { soft: 0 }] as const),
          )
      })
    m.with({ house: part }, () => {
      m.box([x, high + 0.03, 0.17], [wide + 0.06, 0.03, 0.32], 0x6a727c, {
        soft: 0.01,
      })
      m.box([x + 0.1, 1.0, 0.335], [0.08, 0.09, 0.03], PAINT.brass, {
        soft: 0.01,
      })
    })
  })
}

/** Rolled up over the way in, as far as it still goes, and what cars have done to its sides. */
const shutter = ({ tools: { m }, part }: Wall, [from, to]: Span) => {
  const [middle, wide] = [(from + to) / 2, to - from]
  m.with({ house: part }, () => {
    m.with({ gloss: 0.5 }, () => {
      for (let i = 0; i < 4; i += 1)
        m.box(
          [middle, 1.98 + i * 0.085, 0.02],
          [wide - 0.06, 0.075, 0.05],
          mixed(0x8e96a0, 0x5c5248, mess(i + 2) * 0.7),
          { soft: 0.015 },
        )
      m.box([middle, 1.93, 0.03], [wide - 0.04, 0.05, 0.08], 0x5a606a, {
        soft: 0.01,
      })
    })
  })
  // Stripes on what one drives into
  for (const x of [from - 0.02, to + 0.02])
    for (let i = 0; i < 8; i += 1)
      upright(m, part, [0.08 + i * 0.17, 0.25 + i * 0.17], (y, high) =>
        m.box(
          [x, y, 0.1],
          [0.17, high, 0.05],
          i % 2 ? 0x1f2024 : mixed(0xc8982c, 0x7a6a44, mess(i + x)),
          { soft: 0 },
        ),
      )
}

const HUBCAPS = 9
/** What was found along the road, each off another car, and none of them ever fetched. */
const hubcaps = ({ tools: { m }, part }: Wall, x: number) => {
  for (let i = 0; i < HUBCAPS; i += 1) {
    const [column, row] = [i % 3, Math.floor(i / 3)]
    const r = 0.13 + mess(i + 5) * 0.04
    const at: Vec = [
      x + column * 0.42 + (row % 2) * 0.14 + (mess(i) - 0.5) * 0.06,
      1.18 + row * 0.38 + (mess(i + 20) - 0.5) * 0.06,
      0.05,
    ]
    if (i === 5) {
      // Its nail, and a clean round where it was
      m.with({ house: part }, () => {
        m.box([at[0], at[1] + 0.1, 0.05], [0.02, 0.02, 0.04], IRON, {
          soft: 0,
        })
        ring(m, [at[0], at[1], 0.036], r, 0.006, 0x6a6e70)
      })
      continue
    }
    const color = mixed(
      CHROME,
      i % 4 === 1 ? RUST : 0x868e9c,
      mess(i + 9) * 0.8,
    )
    const on = (far: number, side: number, out: number): Vec => {
      const way = (side / 14) * Math.PI * 2
      return [at[0] + Math.sin(way) * far, at[1] + Math.cos(way) * far, out]
    }
    m.with({ house: part, gloss: 1 }, () => {
      for (const [near, far, high, low, dark] of [
        [0.62, 1, 0.075, 0.045, 0],
        [0.3, 0.62, 0.06, 0.075, 0.35],
        [0, 0.3, 0.1, 0.085, i % 2 ? 0.1 : 0.5],
      ])
        for (let side = 0; side < 14; side += 1)
          m.patch(
            [
              on(r * near, side, high),
              on(r * near, side + 1, high),
              on(r * far, side + 1, low),
              on(r * far, side, low),
            ],
            mixed(color, i % 2 ? RED : 0x22242c, dark * (side % 2 ? 1 : 0.6)),
          )
    })
  }
}

const ladder = ({ tools: { m }, part }: Wall, x: number) => {
  m.with({ gloss: 0.4 }, () => {
    for (const side of [-0.2, 0.2])
      upright(m, part, [0.9, 3.15], (y, high) =>
        m.box([x + side, y, 0.19], [0.04, high, 0.04], 0x6c5248, { soft: 0 }),
      )
    m.with({ house: part }, () => {
      for (let i = 0; i < 8; i += 1)
        m.box([x, 1.1 + i * 0.27, 0.19], [0.4, 0.03, 0.03], 0x7a5c4e, {
          soft: 0,
        })
      for (const up of [1.2, 2.1])
        for (const side of [-0.2, 0.2])
          m.box([x + side, up, 0.1], [0.03, 0.03, 0.2], IRON, { soft: 0 })
    })
  })
}

const meter = ({ tools: { m }, part }: Wall, x: number) => {
  m.with({ gloss: 0.6 }, () => {
    m.with({ house: part }, () => {
      m.box([x, 1.2, 0.09], [0.32, 0.44, 0.15], 0x7c858c, { soft: 0.03 })
      m.box([x + 0.42, 1.1, 0.07], [0.22, 0.6, 0.1], 0x68707c, { soft: 0.02 })
      ring(m, [x, 1.44, 0.17], 0.09, 0.014, CHROME)
      m.rod(
        [
          [x + 0.42, 1.7, 0.07],
          [x + 0.42, 2.6, 0.07],
        ],
        ...([0.026, 0x7a8290, 6] as const),
      )
    })
    upright(m, part, [0.1, 1.2], (y, high) =>
      m.post([x, y, 0.07], 0.028, high, 0x7a8290, { sides: 6 }),
    )
  })
}

/** They lean there, and are worth nothing. */
const tyres = ({ tools: { m } }: Wall, x: number) => {
  for (const [by, r, z] of [
    [0, 0.33, 0.1],
    [0.5, 0.3, 0.09],
    [0.27, 0.31, 0.2],
  ]) {
    ring(m, [x + by, r + 0.02, z], r - 0.07, 0.075, 0x202026)
    m.with({ gloss: 0.3 }, () =>
      ring(m, [x + by, r + 0.02, z + 0.055], r - 0.12, 0.02, 0x3a3a42),
    )
  }
}

const spout = ({ tools: { m }, part }: Wall, x: number) => {
  m.with({ gloss: 0.5 }, () =>
    upright(m, part, [0.14, 2.66], (y, high) =>
      m.post([x, y, 0.08], 0.05, high, 0x6e7884, { sides: 7 }),
    ),
  )
  for (const up of [0.6, 1.6, 2.4])
    m.with({ house: up > CUT ? part : 0 }, () =>
      m.box([x, up, 0.06], [0.16, 0.035, 0.12], SEAM, { soft: 0 }),
    )
  streak({ m, part }, x + 0.12, [0.45, 1.5], 0.22, 0x46563a)
}

/** Left from the day it opened: flags on a string, all along, and most of their color gone. */
const pennants = ({ tools: { m }, part, long }: Wall) =>
  m.with({ house: part }, () => {
    const at = (x: number): Vec => [
      x,
      2.17 - 0.07 * Math.sin(((x % 3) / 3) * Math.PI),
      0.29,
    ]
    const steps = Math.round(long * 2)
    m.rod(
      Array.from({ length: steps + 1 }, (_, i) => at((i / steps) * long)),
      ...([0.009, 0x3a3a40, 4] as const),
    )
    for (let i = 0; i < long / 0.13 - 1; i += 1) {
      if (mess(i + 70) > 0.92) continue
      const [x, y, z] = at(0.1 + i * 0.13)
      m.flap(
        [x - 0.055, y, z],
        [x + (mess(i) - 0.5) * 0.06, y - 0.15, z + 0.03],
        [x + 0.055, y, z],
        mixed(
          [0xa83a32, 0xc4c4b8, 0x3a6490][i % 3],
          0x8a8c88,
          mess(i + 9) * 0.6,
        ),
      )
    }
  })

type Station = Piece & Readonly<{ openings: readonly Opening[] }>
/** What is above where its walls are cut is of the house's `part`, and goes away with its roof. */
export const dressStation = (tools: Tools, station: Station, part: number) => {
  const { m, sign } = tools
  const { x, y: z, width, depth } = station
  const wallOf = (side: "south" | "east", long: number): Wall => ({
    ...{ tools, part, long },
    doors: spansOf(station, side, "door"),
    windows: spansOf(station, side, "window"),
  })
  m.at({ x, z: z + depth }, () => {
    const front = wallOf("south", width)
    const [, garage] = front.doors
    boards(front)
    front.windows.forEach((each, i) => goods(front, each, i))
    shutter(front, garage)
    pennants(front)
    phone(front, garage[0] - 1.35)
    air(front, garage[1] + 0.55)
    cage(front, garage[1] + 1.95)
    for (const by of [2.45, 7.15]) overSign(front, by, 0xf0ffd8)
    for (const by of [-1.55, 1.55])
      overSign(front, (garage[0] + garage[1]) / 2 + by, 0xffd08a)
    // Beside the door: how late it is open, which is a lie
    sign(
      {
        ...{
          text: both("RING|FOR SERVICE", "TOQUE|EL TIMBRE"),
          ink: "#2a2a30",
        },
        ...{ board: "#d8c890", font: "plain", glow: 0.2, round: 0.02 },
      },
      ...([[3.5, 1.55, 0.06], [0.5, 0.3], { house: part }] as const),
    )
    m.with({ house: part, gloss: 1 }, () =>
      m.post([3.5, 1.24, 0.06], 0.05, 0.05, PAINT.brass, { sides: 9 }),
    )
  })
  m.at({ x: x + width, z: z + depth, turn: 1 }, () => {
    const side = wallOf("east", depth)
    boards(side)
    side.windows.forEach((each) => goods(side, each, 5))
    hubcaps(side, 0.75)
    tyres(side, 2.35)
    ladder(side, 5.7)
    meter(side, 6.6)
    spout(side, 0.2)
    spout(side, depth - 0.2)
  })
}
