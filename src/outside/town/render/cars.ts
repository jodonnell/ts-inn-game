import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, type Tools } from "./building"
import { ACROSS, hull, type Section } from "./hull"
import { suitcase, wheelAt } from "./luggage"
import { bench, CHROME, lamp, pane, skyAcross, wheels } from "./carParts"
import type { Mason, Vec } from "./mason"

/* Big old cars, along z with their nose to the south, as they were left. */

type Car = (tools: Tools, w: number, d: number, seed: number) => void

const P = PAINT
const [GLASS, GLEAM, SEAM] = [0x1d2740, 0x55698c, 0x2a1c24]

/** Wheels in dark arches, on both sides, as a truck has them. */
const bigWheels = (
  tools: Tools,
  wide: number,
  at: readonly number[],
  r: number,
) =>
  at.forEach((z) => {
    for (const x of [-1, 1])
      tools.m.at({ x: x * (wide / 2 - 0.09), z, turn: x }, () => {
        const arch = (i: number): Vec => {
          const way = (i / 8 - 0.5) * Math.PI
          return [
            Math.sin(way) * (r + 0.06),
            r + Math.cos(way) * (r + 0.05),
            0.085,
          ]
        }
        for (let i = 0; i < 8; i += 1)
          tools.m.patch(
            [arch(i), [0, r, 0.085], arch(i + 1), arch(i)],
            0x14141c,
          )
        wheelAt(tools, [0, 0, 0], r, 0.2)
      })
  })

/** Bumpers and what is round and shines, at the one end or the other. */
const bumper = ({ m }: Tools, wide: number, z: number, high = 0.27) => {
  const bend = Math.sign(z) * 0.1
  m.with({ gloss: 1 }, () => {
    m.rod(
      [
        [-wide * 0.5, high, z - bend * 1.6],
        [-wide * 0.42, high, z],
        [wide * 0.42, high, z],
        [wide * 0.5, high, z - bend * 1.6],
      ],
      0.05,
      CHROME,
      6,
    )
    for (const x of [-0.26, 0.26])
      m.box(
        [x * wide, high - 0.07, z + bend * 0.35],
        [0.06, 0.17, 0.06],
        CHROME,
      )
  })
}

/** What was tied to its roof, by somebody who then went on foot. */
const packed = (tools: Tools, y: number, z: number, seed: number) => {
  if (mess(seed + 4) < 0.55) return
  suitcase(tools, [0, y, z], pick(COLORFUL, seed + 8), { isFlat: true })
  if (mess(seed + 5) > 0.5)
    suitcase(tools, [0.05, y + 0.24, z + 0.04], pick(COLORFUL, seed + 2), {
      ...{ isFlat: true, turn: 0.2 },
    })
}

/** Stands open since somebody got out in a hurry. */
const openDoor = ({ m }: Tools, wide: number, z: number, color: number) =>
  m.at({ x: wide / 2 - 0.04, z, turn: 0.7 }, () => {
    m.with({ gloss: 0.8 }, () =>
      m.box([0, 0.27, -0.36], [0.07, 0.4, 0.72], color, { soft: 0.03 }),
    )
    m.with({ gloss: 1 }, () => {
      m.box([0, 0.67, -0.34], [0.03, 0.3, 0.6], GLASS, { soft: 0.01 })
      m.box([0.045, 0.5, -0.6], [0.03, 0.03, 0.14], CHROME, { soft: 0 })
    })
  })

/** Two colours each: below, and on its roof and along its sides. */
const PAINTS = [
  [0xb8463a, 0xf0e4cc],
  [0x3f8088, 0xf0e8d4],
  [0xd0a03e, 0xf4ecd8],
  [0x7fae94, 0xf2ecdc],
  [0xd8ccb4, 0x8a4038],
  [0x6a8fb4, 0xf0eadc],
] as const
export const paintOf = (seed: number): number => {
  // Those with seeds next to each other are painted in turns.
  const [own] = PAINTS[((Math.round(seed) % 6) + 6) % 6]
  return own
}

type Four<T> = readonly [T, T, T, T]
/** The same on both sides, whose patches go round the other way there. */
const both = (make: (side: 1 | -1) => void) => {
  make(1)
  make(-1)
}
const sided = (side: 1 | -1, [a, b, c, d]: Four<Vec>): Four<Vec> => {
  const to = ([x, y, z]: Vec): Vec => [x * side, y, z]
  return side > 0 ? [to(a), to(b), to(c), to(d)] : [to(b), to(a), to(d), to(c)]
}
/** A thin dark line where two sheets of it meet. */
const seam = (m: Mason, at: Vec, size: Vec) =>
  m.with({ gloss: 0.2 }, () => m.box(at, size, SEAM, { soft: 0 }))
/** What the road has thrown up at its sides */
const dirt = (m: Mason, half: number, [from, to]: readonly [number, number]) =>
  both((side) =>
    m.with({ layer: "worn", gloss: 0 }, () =>
      m.patch(
        sided(side, [
          [half, 0.2, to],
          [half, 0.2, from],
          [half, 0.44, from],
          [half, 0.44, to],
        ]),
        0x6a5a48,
        undefined,
        undefined,
        [0.3, 0.3, 1, 1],
      ),
    ),
  )
/** Needles and a leaf, wherever it is flat enough */
const fallen = (
  m: Mason,
  y: number,
  [half, from, to]: readonly [number, number, number],
  seed: number,
  many = 12,
) => {
  for (let i = 0; i < many; i += 1)
    m.lying(
      [
        (mess(seed + i) - 0.5) * 2 * half,
        y,
        from + mess(seed + i + 30) * (to - from),
      ],
      ...([[0.11, 0.016], 0x6e5436, mess(seed + i + 60) * 4] as const),
    )
  m.at({ x: half * 0.5, y: y + 0.003, z: from + (to - from) * 0.6 }, () =>
    m.flap([-0.06, 0, 0.02], [0.05, 0.01, 0.05], [0.03, 0.01, -0.06], 0xc07a34),
  )
}
const plate = (m: Mason, y: number, z: number) => {
  const out = Math.sign(z)
  m.box([0, y, z], [0.32, 0.14, 0.02], 0xe8dcb0, { soft: 0.004 })
  for (let i = 0; i < 5; i += 1)
    m.box(
      [-0.1 + i * 0.05, y + 0.045, z + out * 0.011],
      ...([[0.025, 0.055, 0.004], 0x2f5a48, { soft: 0 }] as const),
    )
}

/** A low, long one with fins, whose nose and wings stand out from its hood. */
export const car: Car = (tools, w, d, seed) => {
  const { m } = tools
  // Those that stand across have their sides changed.
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = paintOf(seed)
  const [, pale] = PAINTS.find(([own]) => own === color)!
  const [half, end] = [wide / 2, long / 2]
  const hullAt = (
    x: number,
    foot: number,
    sections: readonly Section[],
    own = color,
  ) =>
    m.at({ x: x * half }, () =>
      hull(
        m,
        sections.map(([z, by, high]): Section => [z * end, by * half, high]),
        foot,
        () => own,
      ),
    )
  m.with({ gloss: 0.88 }, () => {
    hullAt(0, 0.18, [
      [-0.985, 0.8, 0.5],
      [-0.95, 0.92, 0.6],
      [-0.6, 0.98, 0.63],
      [0.25, 0.98, 0.63],
      [0.7, 0.97, 0.6],
      [0.93, 0.92, 0.56],
      [0.985, 0.82, 0.46],
    ])
    // Hood and trunk, lower than the wings beside them
    hullAt(0, 0.4, [
      [0.26, 0.52, 0.69],
      [0.36, 0.54, 0.715],
      [0.78, 0.5, 0.69],
      [0.93, 0.46, 0.62],
      [0.975, 0.42, 0.54],
    ])
    hullAt(0, 0.4, [
      [-0.965, 0.46, 0.56],
      [-0.92, 0.52, 0.68],
      [-0.72, 0.54, 0.725],
      [-0.56, 0.54, 0.72],
    ])
    both((side) => {
      hullAt(side * 0.77, 0.34, [
        [0.2, 0.14, 0.62],
        [0.34, 0.19, 0.7],
        [0.7, 0.2, 0.725],
        [0.92, 0.19, 0.7],
        [0.985, 0.17, 0.62],
      ])
      // Its fins get higher and thinner to the back.
      hullAt(side * 0.8, 0.34, [
        [-0.99, 0.1, 0.84],
        [-0.96, 0.12, 0.87],
        [-0.74, 0.16, 0.77],
        [-0.4, 0.17, 0.7],
        [-0.22, 0.13, 0.63],
      ])
    })
  })
  // The cabin: glass all round, between posts and under a roof of the other colour
  const [low, high] = [0.66, 1.05]
  const [front, rear] = [end * 0.3, -end * 0.62]
  const [topFront, topRear] = [end * 0.06, -end * 0.42]
  const [foot, head] = [half * 0.8, half * 0.68]
  const [DEEP, SKY] = [0x141c30, 0x2c3c5c]
  const shades: Four<number> = [DEEP, DEEP, SKY, SKY]
  const VINYL = mixed(pale, 0x8a5a48, 0.45)
  pane(
    m,
    [
      [-foot, low, front],
      [foot, low, front],
      [head, high, topFront],
      [-head, high, topFront],
    ],
    shades,
    (on) => {
      bench(on, [0.06, 0.94], 0.5, mixed(VINYL, DEEP, 0.35))
      bench(on, [0.1, 0.9], 0.18, 0x3a3038)
      // Its steering wheel, its mirror, and a fir of paper that no longer smells
      const [cx, cy] = [0.7, 0.3]
      for (let i = 0; i < 10; i += 1) {
        const on2 = (by: number, far: number): readonly [number, number] => {
          const way = (by / 10) * Math.PI * 2
          return [
            cx + Math.sin(way) * 0.12 * far,
            cy + Math.cos(way) * 0.26 * far,
          ]
        }
        on([on2(i, 0.8), on2(i, 1), on2(i + 1, 1), on2(i + 1, 0.8)], 0xe0d8c8)
      }
      on(
        [
          [0.43, 0.84],
          [0.57, 0.84],
          [0.57, 0.93],
          [0.43, 0.93],
        ],
        0x8a96ac,
      )
      on(
        [
          [0.46, 0.56],
          [0.54, 0.56],
          [0.5, 0.78],
        ],
        0x4f9a5c,
      )
      skyAcross(on, seed)
    },
  )
  pane(
    m,
    [
      [foot, low, rear],
      [-foot, low, rear],
      [-head, high, topRear],
      [head, high, topRear],
    ],
    shades,
    (on) => {
      bench(on, [0.08, 0.92], 0.42, mixed(VINYL, DEEP, 0.35))
      skyAcross(on, seed + 3)
    },
  )
  both((side) => {
    pane(
      m,
      sided(side, [
        [foot, low, front],
        [foot, low, rear],
        [head, high, topRear],
        [head, high, topFront],
      ]),
      shades,
      (on) => {
        const from = (a: number, b: number) =>
          (side > 0 ? [a, b] : [1 - b, 1 - a]) as readonly [number, number]
        bench(on, from(0.34, 0.45), 0.66, VINYL)
        bench(on, from(0.72, 0.84), 0.62, VINYL)
        skyAcross(on, seed + 5 + side)
      },
    )
    // Posts, of which that behind is the widest, and chrome under the windows
    m.with({ gloss: 0.88 }, () => {
      const lean = (z0: number, z1: number, by: number) =>
        m.patch(
          sided(side, [
            [foot + 0.012, low, z0 + by],
            [foot + 0.012, low, z0 - by],
            [head + 0.012, high, z1 - by],
            [head + 0.012, high, z1 + by],
          ]),
          pale,
        )
      lean(rear + 0.14, topRear + 0.1, 0.14)
      lean(-end * 0.16, -end * 0.16, 0.025)
    })
    m.with({ gloss: 1 }, () => {
      for (const [a, b] of [
        [front, topFront],
        [rear, topRear],
      ])
        m.rod(
          [
            [side * foot, low, a],
            [side * head, high, b],
          ],
          ...([0.026, CHROME, 5] as const),
        )
      m.rod(
        [
          [side * (foot + 0.015), low + 0.005, front],
          [side * (foot + 0.015), low + 0.005, rear],
        ],
        ...([0.02, CHROME, 5] as const),
      )
    })
  })
  m.with({ gloss: 0.88 }, () =>
    hull(
      m,
      [
        [topRear - 0.05, head * 0.96, high + 0.02],
        [topRear + 0.03, head * 1.04, high + 0.065],
        [(topRear + topFront) / 2, head * 1.06, high + 0.09],
        [topFront - 0.04, head * 1.04, high + 0.065],
        [topFront + 0.05, head * 0.96, high + 0.02],
      ],
      ...([high - 0.03, () => pale] as const),
    ),
  )
  m.with({ gloss: 1 }, () => {
    for (const x of [-0.3, 0.3])
      m.rod(
        [
          [x - 0.18, low + 0.035, front - 0.015],
          [x + 0.12, low + 0.14, front - 0.12],
        ],
        ...([0.009, P.dark, 4] as const),
      )
    for (const z of [front, rear])
      m.rod(
        [
          [-foot, low, z],
          [foot, low, z],
        ],
        0.018,
        CHROME,
        5,
      )
  })

  // Its sides: a pale flash between two lines of chrome, doors, handles and a mirror
  both((side) => {
    const out = side * half * 0.985
    m.with({ gloss: 0.88 }, () =>
      m.patch(
        sided(side, [
          [half * 0.988, 0.42, end * 0.5],
          [half * 0.988, 0.36, -end * 0.9],
          [half * 0.988, 0.52, -end * 0.9],
          [half * 0.988, 0.47, end * 0.5],
        ]),
        pale,
      ),
    )
    m.with({ gloss: 1 }, () => {
      m.rod(
        [
          [out, 0.475, end * 0.9],
          [out, 0.475, end * 0.5],
          [out, 0.53, -end * 0.93],
        ],
        0.014,
        CHROME,
        4,
      )
      m.rod(
        [
          [out, 0.42, end * 0.5],
          [out, 0.355, -end * 0.93],
        ],
        0.012,
        CHROME,
        4,
      )
      m.box([out, 0.2, 0], [0.03, 0.05, long * 0.42], CHROME, { soft: 0 })
      for (const z of [-0.02, -0.36])
        m.box(
          [out + side * 0.012, 0.565, z * end],
          [0.03, 0.025, 0.13],
          CHROME,
          {
            soft: 0.008,
          },
        )
      m.rod(
        [
          [side * half * 0.86, 0.68, end * 0.24],
          [side * half * 0.95, 0.77, end * 0.25],
        ],
        0.012,
        CHROME,
        4,
      )
      m.ball(
        [side * half * 0.95, 0.79, end * 0.25],
        [0.06, 0.05, 0.03],
        CHROME,
        8,
        5,
      )
    })
    for (const z of [0.26, -0.14, -0.44])
      seam(m, [side * half * 0.982, 0.3, z * end], [0.014, 0.31, 0.012])
    seam(m, [side * half * 0.545, 0.7, end * 0.56], [0.014, 0.006, end * 0.6])
    seam(m, [side * half * 0.55, 0.705, -end * 0.72], [0.014, 0.012, end * 0.3])
  })
  seam(m, [0, 0.705, end * 0.3], [half * 1.06, 0.012, 0.014])
  seam(m, [0, 0.715, -end * 0.58], [half * 1.06, 0.012, 0.014])
  dirt(m, half * 0.992, [-end * 0.9, end * 0.9])

  // Its nose: a wide mouth with bars, two lamps on each side, and something that flies
  m.with({ gloss: 1 }, () => {
    m.box([0, 0.33, end * 0.97], [wide * 0.8, 0.16, 0.06], 0x1a1c26, {
      soft: 0,
    })
    for (const y of [0.345, 0.395, 0.445])
      m.box([0, y, end * 0.985], [wide * 0.8, 0.018, 0.05], CHROME, { soft: 0 })
    for (let i = 0; i < 9; i += 1)
      m.box(
        [(i / 8 - 0.5) * wide * 0.76, 0.34, end * 0.985],
        [0.016, 0.14, 0.06],
        CHROME,
        { soft: 0 },
      )
    m.box([0, 0.7, end * 0.6], [0.035, 0.03, end * 0.58], CHROME, {
      soft: 0.01,
    })
    m.flap(
      [-0.06, 0.74, end * 0.84],
      [0.0, 0.73, end * 0.92],
      [0, 0.77, end * 0.86],
      CHROME,
    )
    m.flap(
      [0, 0.73, end * 0.92],
      [0.06, 0.74, end * 0.84],
      [0, 0.77, end * 0.86],
      CHROME,
    )
  })
  bumper(tools, wide * 0.98, end * 0.99, 0.26)
  bumper(tools, wide * 0.98, -end * 0.99, 0.27)
  const isOn = seed % 5 < 1
  both((side) => {
    lamp(m, [side * half * 0.78, 0.56, end * 0.985], 0.085, 0xe8e4cc)
    m.with({ gloss: 0.9 }, () =>
      m.box(
        [side * half * 0.8, 0.4, end * 0.965],
        [0.12, 0.05, 0.07],
        0xd88a34,
        { soft: 0.015 },
      ),
    )
    // Round ones at the back, one over the other in each fin
    for (const [y, r] of [
      [0.72, 0.062],
      [0.56, 0.07],
    ])
      lamp(m, [side * half * 0.8, y, -end * 0.985], r, 0xc8281e, {
        ...{ isBack: true, glow: isOn ? 2.4 : 0 },
      })
  })
  // One has its lights on still, until its battery is empty
  if (isOn)
    tools.shine([0, 0.5, -end - 0.5], 0xff4030, 0.7, 3, { channel: "dying" })
  plate(m, 0.36, -end * 1.0)
  m.with({ gloss: 1 }, () => {
    m.rod(
      [
        [half * 0.5, 0.2, -end * 0.9],
        [half * 0.5, 0.18, -end * 1.02],
      ],
      0.03,
      0x7a8090,
      7,
    )
    m.rod(
      [
        [-half * 0.8, 0.7, end * 0.4],
        [-half * 0.86, 1.25, end * 0.34],
      ],
      0.007,
      CHROME,
      3,
    )
  })
  wheels(
    m,
    half,
    [-end * 0.62, end * 0.64],
    0.265,
    mess(seed + 21) > 0.6 ? 3 : undefined,
  )
  fallen(m, 0.735, [half * 0.45, end * 0.34, end * 0.75], seed)
  fallen(m, high + 0.095, [half * 0.4, topRear, topFront], seed + 9, 7)
  if (mess(seed + 11) > 0.62) openDoor(tools, wide, end * 0.3, color)
  packed(tools, high + 0.09, (topRear + topFront) / 2, seed)
}

/** A round one to live in, with curtains, a ladder up its back, and a rack for all the rest. */
export const van: Car = (tools, w, d, seed) => {
  const { m } = tools
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = pick([0x4f8a92, 0xc8703e, 0x6a9a72], seed)
  const [half, end] = [wide / 2, long / 2]
  const pale = 0xefe6d0
  const waist = 0.92
  const roof = 1.76
  // Below the waist it is painted, and pale above.
  m.with({ gloss: 0.86 }, () => {
    hull(
      m,
      [
        [-end * 0.985, half * 0.9, waist],
        [-end * 0.95, half * 0.985, waist + 0.03],
        [end * 0.8, half * 0.985, waist + 0.03],
        [end * 0.95, half * 0.93, waist],
        [end * 0.985, half * 0.84, waist - 0.12],
      ],
      ...([0.24, () => color] as const),
    )
    hull(
      m,
      [
        [-end * 0.96, half * 0.84, roof - 0.12],
        [-end * 0.9, half * 0.92, roof - 0.02],
        [-end * 0.2, half * 0.94, roof + 0.03],
        [end * 0.5, half * 0.92, roof],
        [end * 0.6, half * 0.88, roof - 0.08],
        [end * 0.9, half * 0.84, waist + 0.02],
      ],
      ...([waist, () => pale] as const),
    )
  })
  m.with({ gloss: 1 }, () => {
    both((side) => {
      m.box(
        [side * half * 0.985, waist, 0],
        [0.03, 0.035, long * 0.93],
        CHROME,
        { soft: 0 },
      )
      m.box([side * half * 0.985, 0.27, 0], [0.03, 0.05, long * 0.4], CHROME, {
        soft: 0,
      })
    })
    m.box([0, waist, -end * 0.965], [wide * 0.88, 0.035, 0.03], CHROME, {
      soft: 0,
    })
  })
  const [DEEP, SKY] = [0x18203a, 0x34486c]
  const shades: Four<number> = [DEEP, DEEP, SKY, SKY]
  /** A pane in a frame of rubber and chrome */
  const framed = (four: Four<Vec>, draw: Parameters<typeof pane>[3]) => {
    pane(m, four, shades, draw)
    m.with({ gloss: 1 }, () => m.rod([...four, four[0]], 0.02, 0x9aa2b2, 4))
  }
  const curtains = (
    on: Parameters<NonNullable<Parameters<typeof pane>[3]>>[0],
    own: number,
  ) => {
    // Drawn halfway, of two stuffs that don't match
    const folds = 4
    for (const isRight of [false, true])
      for (let i = 0; i < folds; i += 1) {
        const share = (by: number) =>
          (by / folds) * (0.2 + mess(own + (isRight ? 1 : 0)) * 0.2)
        const [a, b] = [share(i), share(i + 1)]
        const [from, to] = isRight ? [1 - b, 1 - a] : [a, b]
        on(
          [
            [from, 0.03],
            [to, 0.03],
            [to, 0.97],
            [from, 0.97],
          ],
          mixed(isRight ? 0xc8843a : 0xb84a58, 0x2a1c2c, i % 2 ? 0.45 : 0.15),
        )
      }
  }
  both((side) => {
    const out = half * 0.962
    for (const [i, [z, deep]] of (
      [
        [end * 0.3, 0.62],
        [-end * 0.14, 0.72],
        [-end * 0.62, 0.78],
      ] as const
    ).entries())
      framed(
        sided(side, [
          [out, 1.04, z + deep / 2],
          [out, 1.04, z - deep / 2],
          [out - 0.035, 1.5, z - deep / 2],
          [out - 0.035, 1.5, z + deep / 2],
        ]),
        (on) => {
          if (i === 0) bench(on, [0.3, 0.7], 0.62, 0x8a5a44)
          else curtains(on, seed + i + side)
          skyAcross(on, seed + i * 3 + side)
        },
      )
    // A door that slides, and slats for the engine
    const x = side * half * 0.99
    for (const z of [0.5, 0.06, -0.38])
      seam(m, [x, 0.3, z * end], [0.014, 0.6, 0.014])
    m.with({ gloss: 1 }, () => {
      m.box([x, 0.76, -end * 0.32], [0.04, 0.03, 0.16], CHROME, { soft: 0.008 })
      m.box([x, 0.76, end * 0.12], [0.04, 0.03, 0.16], CHROME, { soft: 0.008 })
      m.box([x, 0.86, -end * 0.62], [0.02, 0.016, end * 0.5], 0x8a92a2, {
        soft: 0,
      })
      m.rod(
        [
          [side * half * 0.9, 1.1, end * 0.66],
          [side * half * 1.02, 1.16, end * 0.7],
        ],
        0.012,
        CHROME,
        4,
      )
      m.ball(
        [side * half * 1.02, 1.22, end * 0.7],
        [0.05, 0.09, 0.03],
        CHROME,
        8,
        5,
      )
    })
    for (let i = 0; i < 6; i += 1)
      m.box([x, 0.62, -end * 0.66 - i * 0.055], [0.012, 0.17, 0.02], SEAM, {
        soft: 0,
      })
  })
  dirt(m, half * 0.992, [-end * 0.9, end * 0.9])
  // In front: a wide pane on its slope, below it a V of the pale colour
  const slope = (up: number, x: number): Vec => {
    const [y0, y1] = [waist + 0.06, roof - 0.12]
    const [z0, z1] = [end * 0.9, end * 0.63]
    return [x, y0 + (y1 - y0) * up, z0 + (z1 - z0) * up + 0.02]
  }
  framed(
    [
      slope(0.02, -half * 0.76),
      slope(0.02, half * 0.76),
      slope(0.92, half * 0.72),
      slope(0.92, -half * 0.72),
    ],
    (on) => {
      bench(on, [0.08, 0.42], 0.56, 0x8a5a44)
      bench(on, [0.58, 0.92], 0.56, 0x8a5a44)
      on(
        [
          [0.08, 0],
          [0.92, 0],
          [0.92, 0.14],
          [0.08, 0.14],
        ],
        0x54504c,
      )
      skyAcross(on, seed)
    },
  )
  m.with({ gloss: 0.86 }, () =>
    m.flap(
      [0, 0.42, end * 0.992],
      [half * 0.72, waist - 0.12, end * 0.99],
      [-half * 0.72, waist - 0.12, end * 0.99],
      pale,
    ),
  )
  both((side) => {
    lamp(m, [side * half * 0.6, 0.62, end * 0.985], 0.1, 0xe8e4cc)
    m.with({ gloss: 0.92 }, () =>
      m.box(
        [side * half * 0.84, 0.52, -end * 0.985],
        [0.13, 0.26, 0.04],
        0xb8281e,
        { soft: 0.02 },
      ),
    )
    m.with({ gloss: 0.92 }, () =>
      m.box(
        [side * half * 0.84, 0.44, -end * 0.985],
        [0.13, 0.07, 0.045],
        0xd88a34,
        { soft: 0.02 },
      ),
    )
  })
  // Behind: a window, a hatch, a spare wheel in its cover, a ladder, and where it has been
  const back = -end * 0.975
  framed(
    [
      [half * 0.6, 1.06, back],
      [-half * 0.6, 1.06, back],
      [-half * 0.56, 1.5, back + 0.05],
      [half * 0.56, 1.5, back + 0.05],
    ],
    (on) => {
      curtains(on, seed + 20)
      skyAcross(on, seed + 8)
    },
  )
  seam(m, [0, 0.4, back - 0.005], [half * 1.34, 0.014, 0.02])
  for (const x of [-0.67, 0.67])
    seam(m, [half * x, 0.4, back - 0.005], [0.014, 0.52, 0.02])
  m.at({ x: -half * 0.22, y: 0.42, z: back + 0.03, turn: 2 }, () =>
    m.with({ gloss: 0.7 }, () => {
      m.rod(
        [
          [0, 0.25, -0.06],
          [0, 0.25, 0.06],
        ],
        0.25,
        mixed(color, 0x1a1420, 0.3),
        18,
      )
    }),
  )
  lamp(m, [-half * 0.22, 0.67, back - 0.04], 0.15, pale, { isBack: true })
  m.with({ gloss: 1 }, () => {
    for (const x of [0.36, 0.62])
      m.rod(
        [
          [half * x, 0.44, back - 0.05],
          [half * x, 1.7, back - 0.02],
          [half * x, 1.86, back + 0.16],
        ],
        0.017,
        CHROME,
        5,
      )
    for (let i = 0; i < 6; i += 1)
      m.rod(
        [
          [half * 0.36, 0.52 + i * 0.22, back - 0.045],
          [half * 0.62, 0.52 + i * 0.22, back - 0.045],
        ],
        0.014,
        CHROME,
        4,
      )
  })
  for (const [x, y, size, own] of [
    [-0.55, 0.78, 0.14, 0xd8b040],
    [-0.36, 0.94, 0.1, 0x4a8a5a],
    [0.1, 0.8, 0.12, 0xc85a4a],
  ])
    m.box(
      [half * x, y - size / 2, back - 0.012],
      [size, size * 0.7, 0.006],
      own,
      { soft: 0 },
    )
  bumper(tools, wide * 0.97, end * 0.99, 0.3)
  bumper(tools, wide * 0.97, -end * 0.99, 0.3)
  plate(m, 0.38, -end * 1.0)

  // On the roof: ribs, a hatch that is up for some air, and a rack with a tent and what is needed
  for (const x of [-0.56, -0.28, 0.28, 0.56])
    m.with({ gloss: 0.86 }, () =>
      m.box(
        [half * x, roof + 0.005, -end * 0.2],
        [0.05, 0.025, end * 1.2],
        mixed(pale, 0x8a8478, 0.25),
        { soft: 0.01 },
      ),
    )
  m.box([0, roof, end * 0.28], [0.6, 0.09, 0.5], 0x8a8e98, { soft: 0.02 })
  m.with({ gloss: 0.9 }, () =>
    m.patch(
      [
        [-0.3, roof + 0.12, end * 0.28 + 0.26],
        [0.3, roof + 0.12, end * 0.28 + 0.26],
        [0.3, roof + 0.24, end * 0.28 - 0.24],
        [-0.3, roof + 0.24, end * 0.28 - 0.24],
      ],
      0xc8c4b8,
    ),
  )
  const rack = [-end * 0.84, end * 0.04] as const
  const up = roof + 0.14
  m.with({ gloss: 1 }, () => {
    both((side) => {
      m.rod(
        [
          [side * half * 0.7, up, rack[0]],
          [side * half * 0.7, up, rack[1]],
        ],
        0.02,
        0x9aa2b2,
        5,
      )
      for (const z of [rack[0] + 0.1, rack[1] - 0.1])
        m.rod(
          [
            [side * half * 0.7, up, z],
            [side * half * 0.76, roof - 0.04, z],
          ],
          0.018,
          0x9aa2b2,
          4,
        )
    })
    for (let i = 0; i < 6; i += 1) {
      const z = rack[0] + (i / 5) * (rack[1] - rack[0])
      m.rod(
        [
          [-half * 0.7, up, z],
          [half * 0.7, up, z],
        ],
        0.016,
        0x9aa2b2,
        4,
      )
    }
  })
  // A tent, rolled and tied, and two chairs folded flat
  m.rod(
    [
      [-half * 0.5, up + 0.14, rack[0] + 0.24],
      [half * 0.46, up + 0.14, rack[0] + 0.24],
    ],
    0.14,
    0x8a9a5a,
    10,
  )
  for (const x of [-0.3, 0.26])
    m.rod(
      [
        [half * x, up + 0.14, rack[0] + 0.24],
        [half * x + 0.04, up + 0.14, rack[0] + 0.24],
      ],
      0.146,
      0x3a2c24,
      10,
    )
  for (const i of [0, 1])
    m.at(
      {
        x: half * 0.36,
        y: up + 0.03 + i * 0.05,
        z: -end * 0.16,
        turn: i * 0.08,
      },
      () => {
        m.box([0, 0, 0], [0.42, 0.03, 0.62], i ? 0xc8583e : 0x4a7a9a, {
          soft: 0.01,
        })
        m.box([-0.23, 0, 0], [0.03, 0.035, 0.7], 0xb8bcc4, { soft: 0 })
        m.box([0.23, 0, 0], [0.03, 0.035, 0.7], 0xb8bcc4, { soft: 0 })
      },
    )
  suitcase(tools, [-half * 0.32, up + 0.02, -end * 0.3], 0xa8703a, {
    isFlat: true,
    turn: 0.1,
  })
  fallen(m, roof + 0.034, [half * 0.6, -end * 0.8, end * 0.5], seed, 16)
  wheels(m, half, [-end * 0.58, end * 0.62], 0.31)
}

/** What pulls logs out of the hills: a long nose, a cab to sleep in, and two chimneys. */
export const truck: Car = (tools, w, d) => {
  const { m, shine } = tools
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const [half, end] = [wide / 2, long / 2]
  const [red, cream] = [0xa8362c, 0xe6d6b4]
  const nose: readonly Section[] = [
    [0, half * 0.7, 1.45],
    [end * 0.3, half * 0.68, 1.42],
    [end * 0.8, half * 0.6, 1.3],
    [end * 0.96, half * 0.54, 1.18],
  ]
  const cab: readonly Section[] = [
    [-end * 0.8, half * 0.8, 2.2],
    [-end * 0.76, half * 0.86, 2.36],
    [-end * 0.2, half * 0.86, 2.4],
    [-end * 0.02, half * 0.84, 2.3],
    [end * 0.1, half * 0.78, 1.45],
  ]
  // The frame that all of it is on, and its step
  m.box([0, 0.36, -end * 0.05], [wide * 0.5, 0.24, long * 0.9], P.iron)
  m.with({ gloss: 1 }, () => {
    for (const x of [-1, 1]) {
      m.rod(
        [
          [x * half * 0.82, 0.52, -end * 0.46],
          [x * half * 0.82, 0.52, end * 0.2],
        ],
        0.15,
        CHROME,
        9,
      )
      // Its chimneys, with lids
      m.post([x * half * 0.9, 0.7, -end * 0.7], 0.075, 2.25, CHROME)
      m.post([x * half * 0.9, 1.2, -end * 0.7], 0.11, 0.8, 0x9aa2b0)
      m.ball([x * half * 0.9, 2.96, -end * 0.7], [0.1, 0.03, 0.1], CHROME, 8, 4)
    }
  })
  m.with({ gloss: 0.9 }, () => {
    hull(m, nose, 0.55, (across) =>
      across === 1 || across === 8 ? cream : red,
    )
    hull(m, cab, 0.55, (across, along) => {
      const isTop = across > 1 && across < ACROSS - 2
      if (along === 3 && isTop) return across === 4 ? GLEAM : GLASS
      return isTop ? cream : red
    })
    // Rounded wings over its front wheels
    for (const x of [-1, 1])
      m.at({ x: x * half * 0.78 }, () =>
        hull(
          m,
          [
            [end * 0.22, half * 0.2, 0.5],
            [end * 0.36, half * 0.22, 0.86],
            [end * 0.6, half * 0.22, 0.98],
            [end * 0.82, half * 0.22, 0.86],
            [end * 0.92, half * 0.2, 0.6],
          ],
          0.42,
          () => red,
        ),
      )
  })
  m.with({ gloss: 1 }, () => {
    // Side windows, a visor over the big one, and horns on the roof
    for (const x of [-1, 1])
      m.box(
        [x * half * 0.84, 1.6, -end * 0.22],
        [0.07, 0.5, long * 0.17],
        GLASS,
        {
          soft: 0.02,
        },
      )
    m.box([0, 2.2, end * 0.03], [wide * 0.74, 0.06, 0.24], red, { soft: 0.02 })
    for (const x of [-0.16, 0.16])
      m.rod(
        [
          [x, 2.48, -end * 0.36],
          [x, 2.5, -end * 0.1],
        ],
        0.05,
        P.brass,
        7,
      )
    // Its big grille
    m.box([0, 0.52, end * 0.95], [wide * 0.5, 0.72, 0.1], CHROME, {
      soft: 0.04,
    })
    for (let i = 0; i < 6; i += 1)
      m.box(
        [(i / 5 - 0.5) * wide * 0.38, 0.58, end * 0.95 + 0.05],
        [0.05, 0.58, 0.02],
        P.dark,
        {
          soft: 0,
        },
      )
    m.box([0, 0.26, end * 0.96], [wide * 0.96, 0.26, 0.13], CHROME, {
      soft: 0.05,
    })
  })
  // Amber lamps in a row on the roof, which it still blinks with
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5])
    m.with({ glow: 2.6, channel: "dying" }, () =>
      m.ball(
        [x * wide * 0.6, 2.42, -end * 0.06],
        [0.06, 0.05, 0.06],
        0xffa030,
        7,
        5,
      ),
    )
  for (const x of [-1, 1]) {
    m.with({ gloss: 1 }, () =>
      m.ball(
        [x * half * 0.78, 0.8, end * 0.9],
        [0.17, 0.17, 0.11],
        CHROME,
        10,
        6,
      ),
    )
    // One of its lights is still on, for the whole road to see.
    m.with(x > 0 ? { glow: 3, channel: "dying" } : { gloss: 1 }, () =>
      m.ball(
        [x * half * 0.78, 0.8, end * 0.94],
        [0.13, 0.13, 0.09],
        0xfff0c8,
        9,
        6,
      ),
    )
  }
  shine([half * 0.78, 0.9, end + 0.7], 0xffeccc, 1.7, 6.5, { channel: "dying" })
  bigWheels(tools, wide, [end * 0.58, -end * 0.36, -end * 0.8], 0.4)
}
