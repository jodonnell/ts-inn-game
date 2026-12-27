import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT } from "./building"
import { CHROME } from "./carParts"
import type { Mason, Vec } from "./mason"
import type { Make } from "./streetThings"

/*
 * The pumps, and the posts of the roof over them with what hangs there for whoever waits: older
 * than anybody who fills up here, and never quite clean.
 */

const [RED, CREAM, SHADE] = [0xb0302a, 0xe2ddcc, 0x5e1c1c]
const [RUST, INK, DIAL] = [0x7c4226, 0x1c2024, 0xc8ecc6]
/** Behind milk glass */
const MILK = 0xf2f6ff

/** Something that ran down there, or was eaten away from below. It is on what looks to the front. */
const eaten = (
  m: Mason,
  [x, y, z]: Vec,
  [wide, high]: readonly [number, number],
  color: number,
  isFromBelow = false,
) =>
  m.with({ layer: "worn", gloss: 0 }, () => {
    const [low, top] = isFromBelow ? [0.15, 1] : [1, 0.25]
    for (const side of [-1, 1]) {
      const [l, r] = side < 0 ? [x - wide / 2, x] : [x, x + wide / 2]
      m.patch(
        [
          [l, y, z],
          [r, y, z],
          [r, y + high, z],
          [l, y + high, z],
        ],
        ...([color, undefined, undefined] as const),
        side < 0 ? [1, low, top, 1] : [low, 1, 1, top],
      )
    }
  })

/** What it has cost, and how much that was, each number on a drum of its own. */
const dials = (m: Mason, z: number, seed: number) => {
  m.with({ gloss: 1 }, () =>
    m.box([0, 1.1, z - 0.012], [0.53, 0.45, 0.02], CHROME, { soft: 0.008 }),
  )
  m.with({ glow: 1.15 }, () =>
    m.box([0, 1.13, z], [0.47, 0.39, 0.012], DIAL, { soft: 0 }),
  )
  const front = z + 0.014
  for (const [y, many, size] of [
    [1.39, 4, 0.074],
    [1.27, 4, 0.074],
    [1.165, 3, 0.05],
  ] as const) {
    const wide = many * size + 0.02
    m.box([0, y, front], [wide, size + 0.02, 0.006], INK, { soft: 0 })
    for (let i = 0; i < many; i += 1) {
      const x = (i - (many - 1) / 2) * size
      const [w, h] = [size * 0.42, size * 0.72]
      m.with({ glow: 0.75 }, () => {
        const on = (at: Vec, area: Vec) => m.box(at, area, CREAM, { soft: 0 })
        // As much of an 8 as makes it one number or another
        const own = Math.floor(mess(seed + i * 3 + y * 9) * 4)
        const [bar, deep, foot] = [size * 0.14, 0.004, y + 0.01 + size * 0.12]
        on([x + w / 2, foot, front + 0.006], [bar, h, deep])
        if (own !== 1)
          on([x - w / 2, foot, front + 0.006], [bar, h * 0.55, deep])
        if (own !== 1) on([x, foot, front + 0.006], [w, bar, deep])
        if (own > 1) on([x, foot + h * 0.45, front + 0.006], [w, bar, deep])
        if (own !== 2) on([x, foot + h - bar, front + 0.006], [w, bar, deep])
      })
    }
  }
  // One word each beside them, too small to read
  for (const y of [1.43, 1.31])
    m.box([0.195, y, front], [0.05, 0.014, 0.004], SHADE, { soft: 0 })
}

/** On the side one sees: its hose, which hangs down in a loop, and the nozzle in its holder. */
const hose = (m: Mason, seed: number) => {
  const side = -0.3
  m.with({ gloss: 1 }, () => {
    m.box([side - 0.012, 0.98, 0.06], [0.03, 0.34, 0.17], CHROME, {
      soft: 0.01,
    })
    m.post([side - 0.03, 1.42, -0.1], 0.04, 0.06, CHROME, { sides: 8 })
  })
  // The mouth it hangs in
  m.box([side - 0.03, 1.16, 0.06], [0.03, 0.08, 0.1], INK, { soft: 0 })
  m.with({ gloss: 0.9 }, () => {
    m.rod(
      [
        [side - 0.03, 1.2, 0.12],
        [side - 0.07, 1.16, 0.08],
        [side - 0.08, 1.02, 0.05],
        [side - 0.08, 0.93, 0.05],
      ],
      ...([0.027, 0xb4bcc8, 7] as const),
    )
    m.rod(
      [
        [side - 0.08, 1.12, 0.1],
        [side - 0.1, 1.04, 0.13],
        [side - 0.08, 0.95, 0.08],
      ],
      ...([0.009, INK, 4] as const),
    )
  })
  const low = 0.2 + mess(seed) * 0.12
  m.with({ gloss: 0.5 }, () =>
    m.rod(
      Array.from({ length: 13 }, (_, i): Vec => {
        const share = i / 12
        const down = Math.sin(share * Math.PI) ** 0.7
        const top = 1.42 + (0.93 - 1.42) * share
        return [
          side - 0.04 - Math.sin(share * Math.PI) * 0.06 - share * 0.04,
          top + (low - top) * down,
          -0.1 - Math.sin(share * Math.PI * 2) * 0.1 + share * 0.15,
        ]
      }),
      ...([0.03, 0x24242a, 7] as const),
    ),
  )
}

/** Two lenses of milk glass on a neck, with a band about them */
const globe = (m: Mason, seed: number) => {
  m.with({ gloss: 1 }, () => {
    m.box([0, 1.6, 0], [0.42, 0.05, 0.28], CHROME, { soft: 0.02 })
    m.lathe(
      [0, 1.65, 0],
      [
        [0.12, 0],
        [0.07, 0.05],
        [0.1, 0.08],
      ],
      ...([CHROME, 9] as const),
    )
  })
  const y = 1.92
  m.at({ turn: (mess(seed + 4) - 0.5) * 0.12 }, () => {
    m.with({ glow: 0.92 }, () =>
      m.ball([0, y, 0], [0.2, 0.2, 0.1], MILK, 14, 8),
    )
    const ring = (far: number, z: number, thick: number, color: number) =>
      m.rod(
        Array.from({ length: 17 }, (_, i): Vec => {
          const way = (i / 16) * Math.PI * 2
          return [Math.sin(way) * far, y + Math.cos(way) * far, z]
        }),
        ...([thick, color, 5] as const),
      )
    m.with({ gloss: 0.9 }, () => ring(0.2, 0, 0.026, 0x8c929e))
    m.with({ glow: 0.5 }, () => ring(0.135, 0.075, 0.017, 0xd8382c))
  })
}

export const fuelPump: Make = ({ m, shine }, w, _d, seed) => {
  // What it stands on has cracked, and moss has got in.
  m.with({ layer: "plaster" }, () =>
    m.box([0, 0, 0], [w * 0.86, 0.13, w * 0.66], 0x7e8088, { soft: 0.03 }),
  )
  m.with({ gloss: 0.75 }, () => {
    m.box([0, 0.13, 0], [0.6, 0.94, 0.42], RED, { soft: 0.05 })
    m.box([0, 1.07, 0], [0.6, 0.53, 0.42], CREAM, { soft: 0.1 })
    // The door that who mends it opens, pressed out a bit
    m.box([0, 0.24, 0.21], [0.46, 0.66, 0.014], mixed(RED, SHADE, 0.2), {
      soft: 0.008,
    })
  })
  m.with({ gloss: 1 }, () => {
    m.box([0, 1.035, 0], [0.625, 0.05, 0.445], CHROME, { soft: 0.015 })
    m.box([0, 0.13, 0], [0.62, 0.04, 0.44], CHROME, { soft: 0.01 })
    // Three lines of trim that run down its door, a lock, and the hinges
    for (const x of [-0.06, 0, 0.06])
      m.box([x, 0.62, 0.222], [0.02, 0.26, 0.012], CHROME, { soft: 0 })
    m.box([0.18, 0.54, 0.222], [0.035, 0.05, 0.014], CHROME, { soft: 0 })
    for (const y of [0.32, 0.8])
      m.box([-0.235, y, 0.212], [0.03, 0.08, 0.02], CHROME, { soft: 0 })
    // Its corners
    for (const x of [-0.29, 0.29])
      m.box([x, 1.13, 0.197], [0.02, 0.36, 0.02], CHROME, { soft: 0 })
  })
  for (let i = 0; i < 4; i += 1)
    m.box([0, 0.3 + i * 0.045, 0.22], [0.3, 0.016, 0.01], INK, { soft: 0 })
  dials(m, 0.21, seed)
  m.at({ turn: 2 }, () => dials(m, 0.21, seed + 5))
  // A sticker that nobody has read, and one torn off
  const by = mess(seed + 8) * 0.12
  m.box([-0.12 + by, 0.86, 0.226], [0.13, 0.09, 0.004], 0xd9b23c, { soft: 0 })
  m.box([-0.12 + by, 0.895, 0.231], [0.09, 0.014, 0.002], INK, { soft: 0 })
  m.box([0.15, 0.4, 0.226], [0.08, 0.06, 0.003], 0xb8b0a0, { soft: 0 })
  // Rust from below, and from its lock, on both sides that are seen
  const rusts = (z: number, wide: number, own: number) => {
    for (let i = 0; i < 3; i += 1)
      eaten(
        m,
        [(i - 1) * wide * 0.34, 0.14, z],
        [wide * (0.3 + mess(own + i) * 0.3), 0.14 + mess(own + i + 7) * 0.24],
        ...([RUST, true] as const),
      )
    eaten(m, [wide * 0.36, 0.66, z], [0.09, 0.36], RUST)
    eaten(m, [-wide * 0.2, 0.6, z], [0.14, 0.42], 0x3c1a1a)
    eaten(m, [wide * 0.1, 1.46, z], [0.2, 0.12], 0x8a8270)
  }
  rusts(0.2265, 0.5, seed)
  m.at({ turn: 3 }, () => rusts(0.303, 0.34, seed + 20))
  hose(m, seed)
  globe(m, seed)
  shine([0, 1.1, w * 0.6], 0xcfeee0, 0.5, 2.2)
  shine([0, 1.9, 0], MILK, 0.7, 0)
}

/** To put out what shouldn't burn here, checked by somebody in 1961 */
const extinguisher = (m: Mason) => {
  m.with({ gloss: 0.9 }, () => {
    m.post([0, 1, 0.07], 0.062, 0.34, 0xc02a26, { sides: 10, top: 0.055 })
    m.post([0, 1.34, 0.07], 0.022, 0.07, CHROME, { sides: 6 })
  })
  m.rod(
    [
      [0, 1.39, 0.07],
      [0.08, 1.38, 0.09],
      [0.085, 1.2, 0.1],
      [0.075, 1.08, 0.1],
    ],
    ...([0.013, INK, 5] as const),
  )
  m.box([0, 1.13, 0.13], [0.06, 0.09, 0.006], CREAM, { soft: 0 })
  m.box([0, 1.2, 0.01], [0.14, 0.03, 0.02], PAINT.iron, { soft: 0 })
}

/** Tins of oil on wires, two and two. Some have been bought. */
const oilCans = (m: Mason, seed: number) => {
  for (let row = 0; row < 3; row += 1) {
    const y = 0.98 + row * 0.2
    m.box([0, y, 0.06], [0.27, 0.014, 0.12], PAINT.iron, { soft: 0 })
    m.box([0, y + 0.05, 0.122], [0.27, 0.01, 0.008], PAINT.iron, { soft: 0 })
    for (const x of [-0.065, 0.065]) {
      const own = seed + row * 2 + x * 9
      if (mess(own) > 0.8) continue
      const color = [0xc83a2c, 0x2f6fae, 0xd9a83c][row]
      m.with({ gloss: 0.9 }, () => {
        m.post([x, y + 0.014, 0.06], 0.046, 0.14, color, { sides: 9 })
        m.post([x, y + 0.06, 0.06], 0.0475, 0.045, CREAM, { sides: 9 })
      })
    }
  }
}

/** A bucket on a hook with something to do the windows with, and paper, which is out. */
const forWindows = (m: Mason) => {
  m.with({ gloss: 0.7 }, () => {
    m.lathe(
      [0, 0.86, 0.08],
      [
        [0.055, 0],
        [0.075, 0.17],
        [0.062, 0.17],
        [0.058, 0.13],
        [0, 0.13],
      ],
      (row) => (row > 1 ? 0x4a5648 : 0x3a6a94),
      11,
    )
    m.rod(
      [
        [0.02, 0.95, 0.08],
        [0.1, 1.24, 0.1],
      ],
      ...([0.012, 0xc88a3a, 5] as const),
    )
  })
  m.at({ x: 0.1, y: 1.24, z: 0.1, turn: 0.4 }, () => {
    m.box([0, 0, 0], [0.17, 0.03, 0.025], CHROME, { soft: 0 })
    m.box([0, 0.03, 0], [0.17, 0.025, 0.01], INK, { soft: 0 })
  })
  m.with({ gloss: 0.6 }, () =>
    m.box([-0.02, 1.4, 0.05], [0.2, 0.2, 0.1], 0x9aa4b0, { soft: 0.02 }),
  )
  m.box([-0.02, 1.43, 0.102], [0.13, 0.02, 0.004], INK, { soft: 0 })
  m.box([0.01, 1.35, 0.103], [0.05, 0.09, 0.003], 0xe8e4d8, { soft: 0 })
  // The rag that is used in place of it
  m.cloth([-0.1, 1.06, 0.075], [0.0, 1.05, 0.12], 0.19, 0xa86a5a)
}

export const canopyPost: Make = ({ m }, w, _d, seed) => {
  const high = 3.6
  const [wide, white] = [0.26, 0xc4cad0]
  m.with({ gloss: 0.65 }, () => {
    m.box([0, 0, 0], [wide, high, wide], white, { soft: 0.035 })
    for (const [y, tall, color] of [
      [2.52, 0.1, 0xb0302a],
      [2.66, 0.05, 0x2f6fae],
    ])
      m.box([0, y, 0], [wide + 0.012, tall, wide + 0.012], color, {
        soft: 0.02,
      })
    m.box([0, high - 0.16, 0], [w * 0.9, 0.16, w * 0.9], white, { soft: 0.03 })
  })
  // Who backs into it hits this: a pipe full of concrete, striped, and scraped by all who did
  const [far, tall] = [w * 0.46, 0.78]
  m.with({ gloss: 0.5 }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [far, 0],
        [far, tall - 0.05],
        [far - 0.05, tall],
        [0, tall],
      ],
      ...([0xd0a02c, 14] as const),
    )
    for (let i = 0; i < 14; i += 1)
      if (i % 2 === 0) {
        const at = (by: number, y: number): Vec => {
          const way = (by / 14) * Math.PI * 2
          return [
            Math.sin(way) * (far + 0.004),
            y,
            Math.cos(way) * (far + 0.004),
          ]
        }
        for (const low of [0.06, 0.4])
          m.patch(
            [
              at(i, low),
              at(i + 1, low + 0.1),
              at(i + 1, low + 0.28),
              at(i, low + 0.18),
            ],
            INK,
          )
      }
  })
  for (const turn of [0, 1])
    m.at({ turn }, () => {
      const own = seed + turn * 9
      eaten(m, [0.04, 0.8, wide / 2 + 0.003], [0.2, 0.5], RUST, true)
      eaten(m, [-0.03, 1.9, wide / 2 + 0.003], [0.12, 0.6], 0x7e8288)
      m.at({ turn: mess(own) * 0.7 - 0.35 }, () =>
        eaten(m, [0, 0.28, far + 0.006], [0.2, 0.2], 0x9a9ca2),
      )
    })
  const isFirst = mess(seed + 2) > 0.5
  m.at({ turn: 1 }, () => {
    m.at({ z: wide / 2 }, () => forWindows(m))
  })
  m.at({ z: wide / 2 }, () =>
    isFirst ? extinguisher(m) : oilCans(m, seed + 3),
  )
}
