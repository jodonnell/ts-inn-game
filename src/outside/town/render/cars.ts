import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, type Tools } from "./building"
import { ACROSS, hull, type Section } from "./hull"
import { suitcase, wheelAt } from "./luggage"
import type { Vec } from "./mason"

/* Big old cars, along z with their nose to the south, as they were left. */

type Car = (tools: Tools, w: number, d: number, seed: number) => void

const P = PAINT
const [CHROME, GLASS, GLEAM] = [0xc4ccd8, 0x1d2740, 0x55698c]

/** Wheels in dark arches, on both sides. */
const wheels = (tools: Tools, wide: number, at: readonly number[], r: number) =>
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

const headlamps = (
  { m }: Tools,
  wide: number,
  [y, z]: readonly [number, number],
) => {
  for (const x of [-1, 1]) {
    m.with({ gloss: 1 }, () =>
      m.ball([x * wide * 0.35, y, z - 0.03], [0.14, 0.14, 0.08], CHROME, 10, 6),
    )
    m.ball([x * wide * 0.35, y, z + 0.015], [0.1, 0.1, 0.07], 0xf6eecb, 9, 6)
  }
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

export const car: Car = (tools, w, d, seed) => {
  const { m } = tools
  // Those that stand across have their sides changed.
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = pick(
    [0x9c4238, 0x3f7088, 0xb8903e, 0x587a58, 0xcfc4ae, 0x6b4a64],
    seed,
  )
  const [half, end] = [wide / 2, long / 2]
  const body: readonly Section[] = [
    [-end, half * 0.86, 0.5],
    [-end * 0.95, half * 0.95, 0.63],
    [-end * 0.5, half, 0.67],
    [-end * 0.1, half, 0.68],
    [end * 0.35, half, 0.68],
    [end * 0.84, half * 0.96, 0.62],
    [end * 0.97, half * 0.88, 0.52],
    [end, half * 0.78, 0.42],
  ]
  m.with({ gloss: 0.9 }, () => {
    hull(m, body, 0.17, () => color)
    // A crease along its hood, and fins
    m.box([0, 0.655, end * 0.58], [0.05, 0.05, long * 0.24], CHROME, {
      soft: 0.02,
    })
    for (const x of [-1, 1])
      m.at({ x: x * (half - 0.09), z: -end * 0.72 }, () =>
        m.patch(
          x > 0
            ? [
                [0.03, 0.56, 0.42],
                [0.05, 0.56, -0.42],
                [0.05, 0.82, -0.46],
                [0.03, 0.66, 0.42],
              ]
            : [
                [-0.05, 0.56, -0.42],
                [-0.03, 0.56, 0.42],
                [-0.03, 0.66, 0.42],
                [-0.05, 0.82, -0.46],
              ],
          color,
        ),
      )
  })
  // Above, its windows go round, with posts of its color between them
  const cabin: readonly Section[] = [
    [-end * 0.6, half * 0.78, 0.62],
    [-end * 0.4, half * 0.76, 1.03],
    [-end * 0.3, half * 0.76, 1.08],
    [-end * 0.24, half * 0.76, 1.09],
    [end * 0.04, half * 0.75, 1.08],
    [end * 0.1, half * 0.76, 1.04],
    [end * 0.34, half * 0.82, 0.62],
  ]
  const isRoof = (across: number) => across > 1 && across < ACROSS - 2
  m.with({ gloss: 1 }, () =>
    hull(m, cabin, 0.6, (across, along) => {
      const isSlope = along < 1 || along >= cabin.length - 2
      if (isSlope) return across === 4 ? GLEAM : GLASS
      if (isRoof(across)) return mixed(color, 0xf4ead8, 0.55)
      return along === 2 ? color : GLASS
    }),
  )
  // Bands of chrome along its sides
  m.with({ gloss: 1 }, () => {
    for (const x of [-1, 1])
      m.box([x * (half + 0.005), 0.47, 0], [0.025, 0.04, long * 0.78], CHROME, {
        soft: 0,
      })
    m.box([0, 0.33, end - 0.05], [wide * 0.5, 0.15, 0.09], CHROME, {
      soft: 0.03,
    })
    for (let i = 0; i < 6; i += 1)
      m.box(
        [(i / 5 - 0.5) * wide * 0.42, 0.35, end - 0.03],
        [0.03, 0.1, 0.08],
        P.dark,
        {
          soft: 0,
        },
      )
  })
  bumper(tools, wide, end + 0.02)
  bumper(tools, wide, -end - 0.02)
  headlamps(tools, wide, [0.47, end * 0.97])
  // One has its lights on still, until its battery is empty
  const isOn = seed % 5 < 1
  for (const x of [-1, 1])
    m.with(isOn ? { glow: 2.4, channel: "dying" } : { gloss: 1 }, () =>
      m.box([x * wide * 0.37, 0.4, -end], [0.2, 0.13, 0.07], 0xb02a22, {
        soft: 0.03,
      }),
    )
  if (isOn)
    tools.shine([0, 0.5, -end - 0.5], 0xff4030, 0.7, 3, { channel: "dying" })
  wheels(tools, wide, [-end * 0.62, end * 0.62], 0.27)
  if (mess(seed + 11) > 0.62) openDoor(tools, wide, end * 0.3, color)
  packed(tools, 1.08, -end * 0.14, seed)
}

export const van: Car = (tools, w, d, seed) => {
  const { m } = tools
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = pick([0xd8cfba, 0x567a8c, 0xa8604e], seed)
  const [half, end] = [wide / 2, long / 2]
  const pale = mixed(color, 0xf4ead8, 0.6)
  const body: readonly Section[] = [
    [-end, half * 0.92, 1.66],
    [-end * 0.95, half * 0.98, 1.78],
    [-end * 0.3, half, 1.82],
    [end * 0.3, half, 1.82],
    [end * 0.52, half * 0.99, 1.72],
    [end * 0.84, half * 0.98, 1.02],
    [end * 0.97, half * 0.94, 0.86],
    [end, half * 0.88, 0.66],
  ]
  m.with({ gloss: 0.8 }, () =>
    hull(m, body, 0.22, (across, along) => {
      const isTop = across > 0 && across < ACROSS - 1
      if (along === 4 && isTop) return across === 4 ? GLEAM : GLASS
      return isTop && along >= 0 && along < 4 ? pale : color
    }),
  )
  m.with({ gloss: 1 }, () => {
    for (const x of [-1, 1]) {
      for (const [z, wideZ] of [
        [end * 0.36, 0.62],
        [-end * 0.1, 0.72],
        [-end * 0.6, 0.72],
      ])
        m.box([x * (half - 0.005), 1.1, z], [0.05, 0.42, wideZ], GLASS, {
          soft: 0.02,
        })
      m.box(
        [x * (half + 0.01), 0.86, -end * 0.06],
        [0.03, 0.05, long * 0.88],
        CHROME,
        {
          soft: 0,
        },
      )
    }
  })
  bumper(tools, wide, end + 0.03, 0.34)
  bumper(tools, wide, -end - 0.03, 0.34)
  headlamps(tools, wide, [0.66, end * 0.985])
  for (const x of [-1, 1])
    m.with({ gloss: 1 }, () =>
      m.box([x * wide * 0.4, 0.7, -end], [0.12, 0.26, 0.06], 0xb02a22),
    )
  wheels(tools, wide, [-end * 0.6, end * 0.64], 0.33)
  packed(tools, 1.82, -end * 0.3, seed)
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
  wheels(tools, wide, [end * 0.58, -end * 0.36, -end * 0.8], 0.4)
}
