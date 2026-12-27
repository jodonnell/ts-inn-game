import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, pick, type Tools } from "./building"
import type { Mason, Vec } from "./mason"
import { weeds } from "./scrapyard"
import type { Make } from "./streetThings"

/* What stands before the walls of the station: ice in bags, wood by the bundle, and a bin. */

const both = (en: string, es: string) => ({ en, es })
const [RUST, SOOT, SEAL] = [0x7a4022, 0x17171c, 0x59626c]
const FROST = 0xbfe4ff

/** Rust or dirt that runs down something which looks to the south at `z` */
const run = (m: Mason, [x, y, z]: Vec, long: number, color = RUST) =>
  m.with({ layer: "worn", gloss: 0 }, () =>
    m.patch(
      [
        [x - 0.05, y - long, z],
        [x + 0.05, y - long, z],
        [x + 0.05, y, z],
        [x - 0.05, y, z],
      ],
      color,
      undefined,
      undefined,
      [0.95, 0.95, 0.35, 0.35],
    ),
  )

/** A chest with two doors, that hums. Its lock is broken, and so is one of its feet. */
export const iceBox: Make = ({ m, sign, shine }: Tools, w, d, seed) => {
  const front = d / 2
  m.with({ gloss: 0.7 }, () => {
    m.box([0, 0.12, -0.02], [w, 1.13, d - 0.06], 0xc2ccd2, { soft: 0.05 })
    // Its lid is a hood that sticks out, dented by what was put on it.
    m.box([0, 1.2, 0], [w + 0.03, 0.1, d], 0xaeb9c0, { soft: 0.03 })
  })
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      m.box(
        [x * (w / 2 - 0.1), 0, z * (d / 2 - 0.12)],
        [0.1, 0.13, 0.1],
        SOOT,
        {
          soft: 0.01,
        },
      )
  for (const x of [-1, 1]) {
    const middle = (x * w) / 4
    m.box([middle, 0.2, front - 0.05], [w / 2 - 0.06, 0.96, 0.03], SEAL, {
      soft: 0,
    })
    m.with({ gloss: 0.75 }, () =>
      m.box(
        [middle, 0.22, front - 0.035],
        [w / 2 - 0.1, 0.92, 0.04],
        0xd3dce0,
        {
          soft: 0.015,
        },
      ),
    )
    m.with({ gloss: 1 }, () => {
      m.rod(
        [
          [x * 0.09, 0.32, front],
          [x * 0.09, 0.33, front + 0.045],
          [x * 0.09, 0.49, front + 0.045],
          [x * 0.09, 0.5, front],
        ],
        ...([0.014, PAINT.steel, 5] as const),
      )
      for (const y of [0.32, 1.02])
        m.box(
          [x * (w / 2 - 0.04), y, front - 0.02],
          [0.05, 0.09, 0.05],
          0x8a939c,
          {
            soft: 0.008,
          },
        )
    })
    run(m, [x * (w / 2 - 0.07), 0.98, front + 0.004], 0.4)
    run(m, [x * 0.2, 0.3, front + 0.004], 0.12, 0x6a6a5c)
  }
  sign(
    {
      ...{ text: both("ICE", "HIELO"), ink: "#e8f6ff", board: "#2f6fae" },
      ...{ font: "wide", glow: 0.35, channel: "dying" },
    },
    ...([
      [0, 0.86, front + 0.03],
      [w * 0.8, 0.5],
    ] as const),
  )
  // Frost along the seams, and icicles under its hood
  for (let i = 0; i < 9; i += 1) {
    const x = (i / 8 - 0.5) * w * 0.94 + (mess(seed + i) - 0.5) * 0.08
    const long = 0.03 + mess(seed + i + 3) * 0.08
    m.with({ gloss: 0.9 }, () =>
      m.patch(
        [
          [x - 0.014, 1.2, front],
          [x, 1.2 - long, front],
          [x + 0.014, 1.2, front],
          [x - 0.014, 1.2, front],
        ],
        0xdff2f8,
      ),
    )
  }
  // On top: a scoop, two bags that nobody took, and the needles of the year
  m.with({ gloss: 0.8 }, () => {
    for (const [x, z, size] of [
      [-0.56, -0.06, 1],
      [-0.34, 0.08, 0.8],
    ]) {
      m.ball([x, 1.36, z], [0.15 * size, 0.09, 0.12 * size], 0xb4cad4, 9, 5)
      m.ball([x + 0.12 * size, 1.4, z], [0.035, 0.05, 0.03], 0xa43a34, 6, 4)
    }
    m.box([0.42, 1.3, 0.05], [0.2, 0.05, 0.13], 0x9aa4ac, { soft: 0.02 })
    m.rod(
      [
        [0.52, 1.33, 0.05],
        [0.72, 1.36, 0],
      ],
      ...([0.014, 0x9aa4ac, 5] as const),
    )
  })
  for (let i = 0; i < 9; i += 1)
    m.lying(
      [
        (mess(seed + i) - 0.5) * w * 0.9,
        1.304,
        (mess(seed + i + 5) - 0.5) * d * 0.8,
      ],
      ...([[0.11, 0.015], 0x5e4a30, mess(seed + i + 9) * 4] as const),
    )
  // Its grille, at the end that one sees
  for (let i = 0; i < 6; i += 1)
    m.box([w / 2 + 0.003, 0.24 + i * 0.055, 0], [0.008, 0.028, d * 0.5], SOOT, {
      soft: 0,
    })
  shine([0, 1, front + 0.4], FROST, 0.6, 2.4, { channel: "dying" })
}

/** Split logs under a roof of tin, with an axe left in one. Its front is the longer side. */
const woodAlong: Make = ({ m }: Tools, w, d, seed) => {
  const r = 0.115
  const [half, front] = [w / 2, d / 2]
  const heap = (x: number) =>
    1.42 - 0.5 * Math.max(0, (x / half - 0.25) * 1.2) - mess(seed + x * 3) * 0.1
  // What is behind the ends one sees
  m.box([0, 0.08, -0.1], [w - 0.1, 0.8, d * 0.7], 0x1c1410, { soft: 0 })
  for (let row = 0; row < 7; row += 1)
    for (let x = -half + 0.2 + (row % 2) * r; x < half - 0.16; x += r * 2.04) {
      const y = 0.1 + r + row * r * 1.76
      if (y > heap(x)) continue
      const own = seed + row * 13 + x * 7
      const out = front - 0.12 + (mess(own) - 0.5) * 0.12
      const size = r * (0.8 + mess(own + 1) * 0.22)
      const bark = mixed(0x4e3a2c, 0x33281f, mess(own + 2))
      m.with({ layer: "planks" }, () =>
        m.rod(
          [
            [x, y, -front + 0.1],
            [x, y, out],
          ],
          ...([size, bark, 7] as const),
        ),
      )
      // Its cut end, with rings, grey where it is old
      const wood = mixed(0xa9835a, 0x7a6a58, mess(own + 3))
      for (const [by, color, lift] of [
        [0.86, wood, 0.004],
        [0.5, mixed(wood, 0x5a4030, 0.35), 0.007],
        [0.36, mixed(wood, 0xd8b88c, 0.2), 0.01],
      ])
        for (let i = 0; i < 7; i += 1) {
          const at = (k: number): Vec => [
            x + Math.sin((k / 7) * Math.PI * 2) * size * by,
            y + Math.cos((k / 7) * Math.PI * 2) * size * by,
            out + lift,
          ]
          m.patch([at(i + 1), at(i), [x, y, out + lift], at(i + 1)], color)
        }
    }
  m.with({ layer: "planks" }, () => {
    for (const z of [-front + 0.14, front - 0.2])
      m.box([0, 0, z], [w, 0.1, 0.12], 0x3e3026, { soft: 0.01 })
    for (const x of [-half + 0.05, 0, half - 0.05])
      for (const z of [-front + 0.05, front - 0.05]) {
        if (x === 0 && z > 0) continue
        m.box([x, 0, z], [0.1, z > 0 ? 1.78 : 1.6, 0.1], 0x54412f, {
          soft: 0.015,
        })
      }
  })
  // Tin in waves, one sheet of another colour, that slopes to the back
  const [top, low, over] = [1.86, 1.64, 0.16]
  const waves = Math.round(w * 7)
  for (let i = 0; i < waves; i += 1) {
    const at = (by: number) => -half - over + (by / waves) * (w + 2 * over)
    const up = (by: number) => (by % 2 ? 0.028 : 0)
    const sheet = Math.floor((i / waves) * 4)
    m.with({ gloss: 0.4 }, () =>
      m.patch(
        [
          [at(i), top + up(i), front + over],
          [at(i + 1), top + up(i + 1), front + over],
          [at(i + 1), low + up(i + 1), -front - over],
          [at(i), low + up(i), -front - over],
        ],
        mixed(
          sheet === 2 ? 0x6a4a38 : 0x545c62,
          0x343a40,
          mess(i + sheet) * 0.5,
        ),
      ),
    )
  }
  m.box([0, top - 0.06, front + over - 0.02], [w + 0.3, 0.06, 0.03], 0x4c3c2e, {
    soft: 0,
  })
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (let i = 0; i < 5; i += 1) {
      const [x, z] = [
        (mess(seed + i) - 0.5) * w,
        (mess(seed + i + 7) - 0.5) * d * 0.7,
      ]
      const y = (at: number) =>
        low + ((at + front + over) / (d + 2 * over)) * (top - low) + 0.04
      m.patch(
        [
          [x - 0.3, y(z + 0.25), z + 0.25],
          [x + 0.3, y(z + 0.25), z + 0.25],
          [x + 0.3, y(z - 0.25), z - 0.25],
          [x - 0.3, y(z - 0.25), z - 0.25],
        ],
        ...([i % 2 ? 0x3c4a2c : RUST, undefined, undefined] as const),
        [0.7, 0.4, 0.8, 0.45],
      )
    }
  })
  // The axe, in the last one that anybody split
  m.at({ x: half - 0.55, z: front - 0.12 }, () => {
    m.with({ layer: "planks" }, () =>
      m.rod(
        [
          [0.02, 0.98, 0],
          [0.3, 1.34, 0.1],
        ],
        ...([0.018, 0x9a7a50, 6] as const),
      ),
    )
    m.with({ gloss: 0.9 }, () =>
      m.box([0, 0.9, 0], [0.16, 0.1, 0.035], 0x7c848e, { soft: 0.008 }),
    )
  })
  weeds(m, [-half + 0.1, 0, front + 0.04], 0.34, seed)
  weeds(m, [half - 0.3, 0, front + 0.04], 0.26, seed + 6)
}
export const logPile: Make = (tools, w, d, seed) =>
  w >= d
    ? woodAlong(tools, w, d, seed)
    : tools.m.at({ turn: 1 }, () => woodAlong(tools, d, w, seed))

/** A drum that oil came in, with more in it than it holds */
export const drumBin: Make = ({ m }: Tools, w, _d, seed) => {
  const r = w * 0.44
  m.with({ gloss: 0.4 }, () =>
    m.lathe(
      [0, 0, 0],
      [
        [r * 0.97, 0],
        [r, 0.03],
        [r * 0.97, 0.06],
        [r * 0.97, 0.27],
        [r * 1.04, 0.3],
        [r * 0.97, 0.33],
        [r * 0.97, 0.55],
        [r * 1.04, 0.58],
        [r * 0.97, 0.61],
        [r * 0.97, 0.8],
        [r * 1.04, 0.83],
        [r * 0.93, 0.84],
        [r * 0.9, 0.7],
      ],
      (row, side) =>
        mixed(
          row > 3 && row < 6 ? 0xb0aa94 : 0x3a5c70,
          RUST,
          mess(row * 5 + side) > 0.72 ? 0.7 : 0.15,
        ),
      14,
    ),
  )
  m.post([0, 0.62, 0], r * 0.9, 0.09, 0x1c1c20, { sides: 12 })
  // A sack, cups, a box and a wrapper
  m.with({ gloss: 0.7 }, () =>
    m.ball([-0.04, 0.82, -0.03], [0.17, 0.14, 0.16], 0x24262e, 9, 6),
  )
  for (let i = 0; i < 4; i += 1) {
    const way = i * 1.7 + mess(seed)
    m.at(
      { x: Math.cos(way) * r * 0.55, y: 0.78, z: Math.sin(way) * r * 0.55 },
      () =>
        m.lathe(
          [0, 0, 0],
          [
            [0.035, 0],
            [0.05, 0.12],
            [0.04, 0.11],
          ],
          pick([0xc8c2b4, 0xa83c32, 0x4a7a8a], seed + i),
          8,
        ),
    )
  }
  m.at({ x: 0.08, y: 0.76, z: 0.1, turn: 0.3 }, () => {
    m.box([0, 0, 0], [0.2, 0.13, 0.14], 0x9a7c54, { soft: 0.006 })
    m.box([0, 0.05, 0.072], [0.14, 0.05, 0.002], 0xa83c32, { soft: 0 })
  })
  m.flap([0.12, 0.84, -0.02], [0.24, 0.8, 0.02], [0.2, 0.9, -0.09], 0xc8b878)
}

export const BEFORE_WALLS = { bin: drumBin } as const
