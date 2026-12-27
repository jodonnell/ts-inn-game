import type { Opening, Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import type { Look, Mason, Vec } from "./mason"
import { CUT } from "./material"
import type { Written } from "./signs"

/*
 * The two walls of the diner that are seen: enamel in panels with seams and rust, chrome in
 * bands and flutes, glass blocks beside the door, and what one makes out behind its windows,
 * which isn't who sits there.
 */

const [CHROME, SEAM, RUST, DARK] = [0xc4ccd8, 0x4a4f62, 0x8a4a2c, 0x20202a]
const [ROSE, BURGUNDY] = [0xc2566e, 0x6a2234]
const both = (en: string, es: string) => ({ en, es })
type Diner = Piece & Readonly<{ openings: readonly Opening[] }>
export type Span = readonly [from: number, to: number]

/** One wall: along it is x, and out of it is z. */
export type Wall = Readonly<{
  tools: Tools
  part: number
  long: number
  doors: readonly Span[]
  windows: readonly Span[]
}>

/** Something that is cut where the wall is cut: what is above goes away with the roof. */
export const upright = (
  m: Mason,
  part: number,
  [from, to]: Span,
  make: (y: number, high: number) => void,
) => {
  if (from < CUT) make(from, Math.min(to, CUT) - from)
  if (to > CUT)
    m.with({ house: part }, () =>
      make(Math.max(from, CUT), to - Math.max(from, CUT)),
    )
}
/** What is left of a wall between these. */
export const between = (
  long: number,
  holes: readonly Span[],
): readonly Span[] => {
  const sorted = [...holes].sort((a, b) => a[0] - b[0])
  const ends = [0, ...sorted.map(([, to]) => to)]
  const starts = [...sorted.map(([from]) => from), long]
  return ends
    .map((from, i): Span => [from, starts[i]])
    .filter(([from, to]) => to - from > 0.05)
}
/** Dirt that ran down, thin at its sides. */
export const streak = (
  { m, part }: Pick<Wall, "part"> & { m: Mason },
  x: number,
  [low, high]: Span,
  wide: number,
  color: number,
) =>
  upright(m, part, [low, high], (y, tall) =>
    m.with({ layer: "worn", gloss: 0 }, () => {
      const wornAt = (up: number) =>
        0.25 + 0.6 * (1 - (up - low) / (high - low))
      const [a, b] = [wornAt(y), wornAt(y + tall)]
      for (const side of [-1, 1]) {
        const [l, r] = side < 0 ? [x - wide / 2, x] : [x, x + wide / 2]
        m.patch(
          [
            [l, y, 0.022],
            [r, y, 0.022],
            [r, y + tall, 0.022],
            [l, y + tall, 0.022],
          ],
          color,
          undefined,
          undefined,
          side < 0 ? [1, a, b, 1] : [a, 1, 1, b],
        )
      }
    }),
  )

const panels = ({ tools: { m }, part, long, doors, windows }: Wall) => {
  for (const [from, to] of between(long, [...doors, ...windows])) {
    // A band of rose enamel, and the seams between its sheets
    m.with({ gloss: 0.72, house: part }, () =>
      m.box([(from + to) / 2, 1.02, 0], [to - from, 0.36, 0.03], ROSE, {
        soft: 0,
      }),
    )
    const many = Math.max(1, Math.round((to - from) / 1.15))
    for (let i = 0; i <= many; i += 1) {
      const x = Math.min(
        to - 0.02,
        Math.max(from + 0.02, from + (i / many) * (to - from)),
      )
      upright(m, part, [0.44, 2.18], (y, high) => {
        m.box([x, y, 0.01], [0.03, high, 0.035], SEAM, { soft: 0 })
        m.with({ gloss: 1 }, () =>
          m.box([x + 0.024, y, 0.012], [0.014, high, 0.05], CHROME, {
            soft: 0,
          }),
        )
      })
      // Rivets, and rust that ran down from some of them
      for (const up of [0.62, 1.5, 2.06])
        m.with({ gloss: 1, house: up > CUT ? part : 0 }, () =>
          m.box([x - 0.05, up, 0.012], [0.03, 0.03, 0.02], CHROME, { soft: 0 }),
        )
      if (mess(x * 7 + long) > 0.45)
        streak(
          { m, part },
          ...([x - 0.05, [1.5 - 0.3 - mess(x * 3) * 0.9, 1.5]] as const),
          ...([0.15, RUST] as const),
        )
    }
    // Splashes from the gravel, all along
    m.with({ layer: "worn" }, () =>
      m.patch(
        [
          [from, 0.42, 0.024],
          [to, 0.42, 0.024],
          [to, 0.9, 0.024],
          [from, 0.9, 0.024],
        ],
        0x6e5c5c,
        undefined,
        undefined,
        [0.5, 0.5, 1, 1],
      ),
    )
  }
  // Flutes of chrome along its foot
  for (const [from, to] of between(long, doors)) {
    m.with({ gloss: 1 }, () => {
      m.box([(from + to) / 2, 0.36, 0.06], [to - from, 0.06, 0.1], CHROME, {
        soft: 0.02,
      })
      m.box([(from + to) / 2, 0.06, 0.06], [to - from, 0.04, 0.09], CHROME, {
        soft: 0,
      })
    })
    const many = Math.round((to - from) / 0.14)
    m.with({ gloss: 1 }, () => {
      for (let i = 0; i < many; i += 1) {
        const x = from + ((i + 0.5) / many) * (to - from)
        // Some are dented, and a few have come off.
        if (mess(i + long) > 0.95) continue
        m.box(
          [x, 0.1, 0.075],
          [0.085, 0.26, 0.05 - (mess(i * 3 + long) > 0.86 ? 0.02 : 0)],
          mixed(CHROME, 0x8a93a4, mess(i + 9)),
          { soft: 0.02 },
        )
      }
    })
  }
  // Three bands over the windows, and the gutter
  m.with({ gloss: 1, house: part }, () => {
    for (const up of [2.24, 2.38, 2.52])
      m.box([long / 2, up, 0.03], [long, 0.07, 0.08], CHROME, { soft: 0.02 })
  })
}

/** From the bottom of a window: what stands on the table behind it, dark before the light. */
const behindGlass = (
  { tools, part, windows }: Wall,
  [from, to]: Span,
  number: number,
) => {
  const { m } = tools
  const [middle, wide] = [(from + to) / 2, to - from]
  const seed = number * 13 + wide * 7 + windows.length
  const lit = (glow: number): Look => ({ glow, gloss: 0 })
  const flat = (
    [x0, x1]: Span,
    [y0, y1]: Span,
    color: number,
    glow = 0.34,
    z = 0.024,
  ) =>
    upright(m, part, [y0, y1], (y, high) =>
      m.with(lit(glow), () =>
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
  const [l, r] = [from + 0.07, to - 0.07]
  // It gets darker to the sides and to the bottom, about a lamp that hangs in the middle.
  m.with({ house: part, glow: 1 }, () => {
    const [cy, many] = [1.5, 12]
    const on = (i: number): Vec => {
      const way = (i / many) * Math.PI * 2
      const [dx, dy] = [Math.sin(way), Math.cos(way)]
      const far = Math.min(
        (wide / 2 - 0.07) / Math.max(0.001, Math.abs(dx)),
        dy > 0
          ? (2.03 - cy) / Math.max(0.001, dy)
          : (cy - CUT) / Math.max(0.001, -dy),
      )
      return [middle + dx * far, cy + dy * far, 0.02]
    }
    for (let i = 0; i < many; i += 1)
      m.patch(
        [[middle, cy, 0.02], on(i + 1), on(i), [middle, cy, 0.02]],
        [0xffd9a0, 0xc98a58, 0xc98a58, 0xffd9a0],
        undefined,
        undefined,
        [0.15, 0.06, 0.06, 0.15],
      )
  })
  flat([l, r], [0.47, CUT], 0xb27a50, 0.42, 0.018)
  // The backs of two benches, and the table between them
  const top = 0.98
  for (const [a, b] of [
    [l, l + 0.36],
    [r - 0.36, r],
  ] as const) {
    flat([a, b], [0.47, top + 0.16], BURGUNDY, 0.3)
    flat([a, b], [top + 0.16, top + 0.2], 0xd8b0a0, 0.4)
    for (const by of [0.12, 0.24])
      flat([a + by, a + by + 0.015], [0.5, top + 0.14], 0x3a1220, 0.2, 0.026)
  }
  flat([l + 0.5, r - 0.5], [0.74, 0.79], 0xf4e8d8, 0.5)
  flat([middle - 0.04, middle + 0.04], [0.47, 0.74], 0x6a5048, 0.3)
  const things = [
    // Ketchup, mustard, sugar, napkins, and what somebody had
    [0.06, 0.2, 0xb8281e],
    [0.055, 0.17, 0xd9a32c],
    [0.08, 0.15, 0xf0eadc],
    [0.13, 0.13, 0x8d95a5],
    [0.09, 0.1, 0xe8dcc8],
  ] as const
  things.forEach(([w, h, color], i) => {
    const x = middle + (i - 2) * 0.2 + (mess(seed + i) - 0.5) * 0.09
    flat([x - w / 2, x + w / 2], [0.79, 0.79 + h], color, 0.36, 0.026)
    if (i < 3)
      flat(
        [x - w * 0.2, x + w * 0.2],
        [0.79 + h, 0.83 + h],
        ...([mixed(color, DARK, 0.5), 0.3, 0.026] as const),
      )
  })
  m.with({ house: part }, () => {
    // The lamp
    m.with(lit(0.3), () => {
      m.patch(
        [
          [middle - 0.2, 1.56, 0.03],
          [middle + 0.2, 1.56, 0.03],
          [middle + 0.05, 1.74, 0.03],
          [middle - 0.05, 1.74, 0.03],
        ],
        0x9a2c34,
      )
      m.box([middle, 1.74, 0.022], [0.016, 0.3, 0.01], DARK, { soft: 0 })
    })
    m.with(lit(2), () =>
      m.patch(
        [
          [middle - 0.1, 1.51, 0.032],
          [middle + 0.1, 1.51, 0.032],
          [middle + 0.1, 1.56, 0.032],
          [middle - 0.1, 1.56, 0.032],
        ],
        0xfff0cc,
      ),
    )
    // A short curtain of checks, in scallops
    const folds = Math.round(wide / 0.17)
    for (let i = 0; i < folds; i += 1) {
      const [a, b] = [
        l + (i / folds) * (r - l),
        l + ((i + 1) / folds) * (r - l),
      ]
      const low = 1.84 - 0.03 * (i % 2)
      m.with(lit(0.42), () => {
        m.patch(
          [
            [a, low + 0.03, 0.036],
            [(a + b) / 2, low, 0.036],
            [b, low + 0.03, 0.036],
            [b, 2.04, 0.036],
          ],
          i % 2 ? 0xe8d8c8 : 0xb84450,
        )
        m.patch(
          [
            [a, low + 0.03, 0.036],
            [b, 2.04, 0.036],
            [a, 2.04, 0.036],
            [a, low + 0.03, 0.036],
          ],
          i % 2 ? 0xe8d8c8 : 0xb84450,
        )
        m.box([(a + b) / 2, 1.92, 0.037], [b - a, 0.035, 0.004], 0x8a3440, {
          soft: 0,
        })
      })
    }
  })
  // The sky in the glass, across it
  m.with({ house: part, glow: 0.62 }, () => {
    for (const [at, w] of [
      [0.2, 0.05],
      [0.29, 0.025],
      [0.72, 0.04],
    ] as const) {
      const x = from + wide * at
      m.patch(
        [
          [x, 1.2, 0.04],
          [x + w, 1.2, 0.04],
          [x + w + 0.3, 1.78, 0.04],
          [x + 0.3, 1.78, 0.04],
        ],
        0xffe6d0,
      )
    }
  })
  // Damp in its corners, and drops on its sill
  m.with({ gloss: 0.8 }, () => {
    for (let i = 0; i < 6; i += 1)
      m.ball(
        [from + mess(seed + i + 3) * wide, 0.462, 0.1 + mess(i) * 0.04],
        ...([[0.022, 0.012, 0.018], 0x8a9ab8, 5, 3] as const),
      )
  })
}

/** Blocks of thick glass with light in them, on both sides of a door. */
const glassBlocks = ({ tools: { m }, part, doors }: Wall) => {
  for (const [from, to] of doors)
    for (const [side, x0] of [
      [0, from - 0.62],
      [1, to + 0.2],
    ]) {
      const size = 0.2
      upright(m, part, [0.44, 2.16], (y, high) =>
        m.box([x0 + 0.21, y, 0.01], [0.48, high, 0.05], 0xb8b4c4, { soft: 0 }),
      )
      for (let row = 0; row < 8; row += 1)
        for (const column of [0, 1]) {
          const y = row < 2 ? 0.48 + row * 0.22 : 0.98 + (row - 2) * 0.194
          const own = side * 40 + row * 2 + column
          m.with(
            {
              ...{ glow: 0.36 + mess(own) * 0.5, channel: "neon" },
              house: y > CUT ? part : 0,
            },
            () =>
              m.box(
                [x0 + 0.105 + column * 0.21, y, 0.04],
                [size - 0.02, 0.17, 0.05],
                mixed(
                  0xff8ab4,
                  0x8ac0ff,
                  row / 7 + (mess(own + 3) - 0.5) * 0.3,
                ),
                { soft: 0.025 },
              ),
          )
        }
    }
}

const onFront = (wall: Wall) => {
  const { tools, part, doors } = wall
  const { m, sign, shine } = tools
  const [[, after]] = doors
  const high = { house: part }
  // Beside the door, once one is past the glass: what there is today, under a small lamp
  const x = after + 1
  m.with(high, () => {
    m.with({ layer: "planks" }, () =>
      m.box([x, 1.0, 0.04], [0.42, 0.72, 0.05], 0x5a3a2a, { soft: 0.015 }),
    )
    m.box([x, 1.05, 0.066], [0.35, 0.62, 0.012], 0x1e2c28, { soft: 0 })
    m.with({ gloss: 1 }, () =>
      m.rod(
        [
          [x, 1.86, 0.02],
          [x, 1.92, 0.12],
          [x, 1.86, 0.2],
        ],
        ...([0.018, PAINT.brass, 5] as const),
      ),
    )
    m.with({ glow: 1.8 }, () =>
      m.ball([x, 1.82, 0.2], [0.045, 0.045, 0.045], 0xffd49a, 7, 5),
    )
  })
  sign(
    {
      text: both("TODAY|PIE|PIE|NO SOUP", "HOY|TARTA|TARTA|SIN SOPA"),
      ...{ ink: "#e8e4d0", font: "hand", glow: 0.35 },
    },
    ...([[x, 1.36, 0.08], [0.33, 0.56], high] as const),
  )
  shine([x, 1.7, 0.5], 0xffc484, 0.8, 1.9)
}

const cards = (
  { tools: { sign, m }, part, windows }: Wall,
  isFront: boolean,
) => {
  const all: readonly (readonly [number, Written, string])[] = isFront
    ? [
        [0, both("HELP WANTED|NIGHTS", "SE BUSCA|TURNO DE NOCHE"), "#8a2430"],
        [2, both("PIE|75c", "TARTA|75c"), "#2c4a6a"],
        [3, both("LOST|ONE CAT", "PERDIDO|UN GATO"), "#3a3430"],
      ]
    : [[0, both("NO CREDIT|DON'T ASK", "NO SE FÍA|NI PREGUNTE"), "#8a2430"]]
  for (const [i, text, ink] of all) {
    const [from, to] = windows[i]
    const x = i % 2 ? to - 0.46 : from + 0.46
    // It is stuck to the glass with tape.
    sign(
      { text, ink, board: "#efe6d0", font: "plain", glow: 0.5, round: 0.02 },
      ...([[x, 1.42, 0.046], [0.5, 0.36], { house: part }] as const),
    )
    m.with({ house: part, glow: 0.5 }, () => {
      for (const by of [-0.24, 0.24])
        m.box([x + by, 1.57, 0.05], [0.09, 0.03, 0.004], 0xd8c89a, { soft: 0 })
    })
  }
}

/** Where nobody looks: what it runs on, and a sign that was here before the neon. */
const onSide = ({ tools, part, long }: Wall) => {
  const { m, sign } = tools
  const high = { house: part }
  // The north end is on the right.
  const board = long - 3.1
  m.with({ ...high, layer: "planks" }, () =>
    m.box([board, 1.03, 0.03], [2.3, 1.06, 0.05], 0xb0a488, { soft: 0.02 }),
  )
  sign(
    {
      text: both("GOOD COFFEE|SINCE 1949", "BUEN CAFÉ|DESDE 1949"),
      ...{ ink: "#efe2c4", board: "#8a3a34", rim: "#d8c49a", font: "shop" },
    },
    ...([[board, 1.56, 0.062], [2.2, 0.98], high] as const),
  )
  for (const [by, low] of [
    [-0.9, 1.05],
    [0.7, 1.2],
    [0.2, 1.02],
  ])
    streak({ m, part }, board + by, [low - 0.5, low + 0.3], 0.24, RUST)
  // The meter, and its pipes
  const x = long - 1
  m.with({ gloss: 0.6 }, () => {
    m.with(high, () => {
      m.box([x, 1.1, 0.1], [0.36, 0.5, 0.16], 0x8a93a2, { soft: 0.03 })
      m.box([x + 0.5, 1.2, 0.08], [0.26, 0.34, 0.12], 0x6a7382, { soft: 0.02 })
      m.rod(
        [
          [x, 1.6, 0.08],
          [x, 2.7, 0.08],
        ],
        0.03,
        0x7a8290,
        6,
      )
      m.rod(
        [
          [x + 0.18, 1.3, 0.08],
          [x + 0.4, 1.3, 0.08],
        ],
        0.02,
        0x7a8290,
        5,
      )
    })
    upright(m, part, [0.1, 1.12], (y, tall) =>
      m.post([x, y, 0.08], 0.03, tall, 0x7a8290, { sides: 6 }),
    )
  })
  m.with({ ...high, gloss: 1 }, () =>
    m.lathe(
      [x, 1.38, 0.17],
      [
        [0.1, 0],
        [0.1, 0.03],
        [0, 0.05],
      ],
      0xcdd8e4,
      10,
    ),
  )
  m.with(high, () =>
    m.box([x + 0.5, 1.4, 0.142], [0.12, 0.06, 0.006], 0xe0b43c, { soft: 0 }),
  )
  // A hose on its hook
  m.with(high, () => {
    for (const far of [0.17, 0.21, 0.25])
      m.rod(
        Array.from({ length: 13 }, (_, i): Vec => {
          const way = (i / 12) * Math.PI * 2
          return [
            long - 5.1 + Math.sin(way) * far,
            1.4 + Math.cos(way) * far * 1.12,
            0.08 + (far - 0.17) * 0.4,
          ]
        }),
        ...([0.026, 0x3f7a4c, 5] as const),
      )
    m.box([long - 5.1, 1.58, 0.02], [0.16, 0.05, 0.16], PAINT.iron)
  })
}

/** Down the corners, for the rain */
const spout = ({ tools: { m }, part }: Wall, x: number) => {
  m.with({ gloss: 0.8 }, () => {
    upright(m, part, [0.16, 2.72], (y, high) =>
      m.box([x, y, 0.07], [0.12, high, 0.1], 0x9aa3b4, { soft: 0.03 }),
    )
    m.box([x, 0.08, 0.14], [0.13, 0.1, 0.2], 0x9aa3b4, { soft: 0.03 })
    for (const up of [0.7, 1.7, 2.6])
      m.with({ house: up > CUT ? part : 0 }, () =>
        m.box([x, up, 0.075], [0.2, 0.04, 0.115], SEAM, { soft: 0 }),
      )
  })
  streak({ m, part }, x + 0.14, [0.45, 1.6], 0.2, 0x4a5448)
}

export const spansOf = (
  { openings, depth }: Diner,
  side: "south" | "east",
  is: "door" | "window",
): readonly Span[] =>
  openings
    .filter((each) => each.side === side && each.is === is)
    .map(({ at, wide }): Span =>
      // Along the east wall one looks from the south on.
      side === "south" ? [at, at + wide] : [depth - at - wide, depth - at],
    )

/** What is above where its walls are cut is of the house's `part`, and goes away with its roof. */
export const dressDiner = (tools: Tools, diner: Diner, part: number) => {
  const { m } = tools
  const { x, y: z, width, depth } = diner
  const wallOf = (side: "south" | "east", long: number): Wall => ({
    ...{ tools, part, long },
    doors: spansOf(diner, side, "door"),
    windows: spansOf(diner, side, "window"),
  })
  m.at({ x, z: z + depth }, () => {
    const front = wallOf("south", width)
    panels(front)
    glassBlocks(front)
    front.windows.forEach((each, i) => behindGlass(front, each, i))
    onFront(front)
    cards(front, true)
    spout(front, 0.2)
  })
  m.at({ x: x + width, z: z + depth, turn: 1 }, () => {
    const side = wallOf("east", depth)
    panels(side)
    side.windows.forEach((each, i) => behindGlass(side, each, i + 9))
    cards(side, false)
    onSide(side)
    spout(side, depth - 0.2)
  })
  // Chrome goes round the corner.
  m.with({ gloss: 1 }, () =>
    upright(m, part, [0, 2.66], (y, high) =>
      m.post([x + width, y, z + depth], 0.1, high, CHROME, { sides: 12 }),
    ),
  )
}
