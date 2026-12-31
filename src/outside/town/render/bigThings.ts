import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { COLORFUL, PAINT, pick, WARM, type Tools } from "./building"
import type { Vec } from "./mason"
import { wheelAt, type Make } from "./streetThings"

/* What there is one of, or few: of the fair, the playground and the roads. */

const P = PAINT

/** What turns of the carousel: its floor, its horses and its roof. */
export const carouselOf = (tools: Tools, r: number) => {
  const { m } = tools
  m.with({ layer: "planks" }, () =>
    m.lathe(
      [0, 0.12, 0],
      [
        [r, 0],
        [r, 0.12],
        [0, 0.13],
      ],
      0xb5834a,
      20,
    ),
  )
  m.lathe(
    [0, 0.2, 0],
    [
      [0.6, 0],
      [0.55, 2],
    ],
    (_, side) => (side % 2 ? P.cream : P.red),
    12,
  )
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * 2 * Math.PI
    const [x, z] = [Math.sin(a) * r * 0.72, Math.cos(a) * r * 0.72]
    m.post([x, 0.2, z], 0.03, 2.1, P.brass, { sides: 6 })
    m.at({ x, y: 0.62 + (i % 2) * 0.24, z, turn: a / (Math.PI / 2) }, () => {
      const color = pick([P.white, 0xd8a878, 0x9a6a4a, 0xe8d0d8], i)
      m.ball([0, 0.2, 0], [0.42, 0.18, 0.16], color, 9, 6)
      m.rod(
        [
          [0.28, 0.26, 0],
          [0.42, 0.52, 0],
          [0.62, 0.48, 0],
        ],
        0.09,
        color,
        6,
      )
      for (const lx of [-0.28, 0.26])
        for (const lz of [-0.08, 0.08])
          m.rod(
            [
              [lx, 0.12, lz],
              [lx * 1.4, -0.16, lz],
            ],
            0.035,
            color,
            4,
          )
      m.box([0, 0.34, 0], [0.24, 0.06, 0.26], pick(COLORFUL, i + 3), {
        soft: 0.02,
      })
    })
  }
  const cloth = (_: number, side: number) => (side % 2 ? P.cream : 0xc8433a)
  m.lathe(
    [0, 2.2, 0],
    [
      [r + 0.12, 0],
      [r + 0.12, 0.3],
    ],
    cloth,
    20,
  )
  m.lathe(
    [0, 2.5, 0],
    [
      [r + 0.15, 0],
      [0.2, 1.3],
      [0, 1.32],
    ],
    cloth,
    20,
  )
  m.ball([0, 3.9, 0], [0.16, 0.2, 0.16], P.brass)
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * 2 * Math.PI
    m.with({ glow: 2.8, channel: i % 6 === 2 ? "dying" : "steady" }, () =>
      m.ball(
        [Math.sin(a) * (r + 0.16), 2.34, Math.cos(a) * (r + 0.16)],
        [0.07, 0.07, 0.07],
        0xffc46a,
        6,
        4,
      ),
    )
  }
}

export const BIG_THINGS: Readonly<Partial<Record<ThingKind, Make>>> = {
  carousel({ m, shine }, w) {
    m.with({ layer: "slabs" }, () =>
      m.lathe(
        [0, 0, 0],
        [
          [w / 2, 0],
          [w / 2, 0.1],
          [0, 0.11],
        ],
        0x8a8290,
        20,
      ),
    )
    for (const [x, z] of [
      [0, 1],
      [0.87, -0.5],
      [-0.87, -0.5],
    ])
      shine([x * w * 0.46, 2.2, z * w * 0.46], 0xffc070, 1.2, 6, {
        isUnseen: true,
      })
  },
  tent({ m, shine }, w, d) {
    const [a, b, h] = [w / 2, d / 2, 1.7]
    const many = 8
    const top: Vec = [0, 3.7, 0]
    for (let i = 0; i < many; i += 1) {
      const [s, t] = [i / many - 0.5, (i + 1) / many - 0.5]
      const own = i % 2 ? P.cream : 0x5a4a98
      m.patch(
        [
          [s * w, 0, b],
          [t * w, 0, b],
          [t * w * 0.96, h, b],
          [s * w * 0.96, h, b],
        ],
        own,
      )
      m.patch(
        [
          [a, 0, -s * d],
          [a, 0, -t * d],
          [a * 0.96, h, -t * d],
          [a * 0.96, h, -s * d],
        ],
        own,
      )
      m.patch(
        [[s * w * 1.08, h, b * 1.08], [t * w * 1.08, h, b * 1.08], top, top],
        own,
      )
      m.patch(
        [[a * 1.08, h, -s * d * 1.08], [a * 1.08, h, -t * d * 1.08], top, top],
        own,
      )
      m.patch(
        [[t * w * 1.08, h, -b * 1.08], [s * w * 1.08, h, -b * 1.08], top, top],
        own,
      )
      m.patch(
        [
          [-a * 1.08, h, t * d * -1.08],
          [-a * 1.08, h, s * d * -1.08],
          top,
          top,
        ],
        own,
      )
    }
    m.with({ glow: 1.4 }, () =>
      m.flap(
        [-0.5, 0, b + 0.02],
        [0.5, 0, b + 0.02],
        [0, 1.6, b + 0.02],
        0xb070ff,
      ),
    )
    m.rod(
      [
        [0, 3.6, 0],
        [0, 4.3, 0],
      ],
      0.04,
      P.brass,
    )
    m.cloth([0.02, 4.25, 0], [0.7, 4.2, 0], 0.3, P.red)
    shine([0, 1.2, b + 0.6], 0xa468ff, 1.5, 5)
  },
  caravan({ m, shine }, w, d) {
    m.with({ gloss: 0.6 }, () => {
      m.box([0, 0.42, 0], [w - 0.3, 1.1, d - 0.2], 0x4f8a78, { soft: 0.1 })
      m.box([0, 1.5, 0], [w, 0.14, d], P.brass, { soft: 0.04 })
      m.box([0, 1.62, 0], [w - 0.2, 0.5, d - 0.2], 0xc8433a, { soft: 0.24 })
    })
    const wheels = { m } as Tools
    for (const x of [-w * 0.3, w * 0.3])
      wheelAt(wheels, [x, 0, d / 2 - 0.04], 0.36, 0.1)
    m.with({ glow: 1 }, () =>
      m.box([-0.8, 0.86, d / 2 - 0.09], [0.7, 0.5, 0.03], 0xffc070, {
        soft: 0,
      }),
    )
    m.with({ layer: "planks" }, () =>
      m.box([0.8, 0.44, d / 2 - 0.09], [0.7, 1.05, 0.05], P.brass, {
        soft: 0.02,
      }),
    )
    for (let i = 0; i < 3; i += 1)
      m.box(
        [0.8, 0, d / 2 + 0.1 + i * 0.16],
        [0.7, 0.4 - i * 0.13, 0.16],
        P.pale,
      )
    shine([-0.8, 1, d / 2 + 0.4], WARM, 1, 4)
  },
  swingboat({ m }, w, d, seed) {
    for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) {
      m.rod(
        [
          [x, 0, -d / 2],
          [x, 2.6, 0],
          [x, 0, d / 2],
        ],
        0.08,
        P.cream,
        6,
      )
    }
    m.rod(
      [
        [-w / 2, 2.6, 0],
        [w / 2, 2.6, 0],
      ],
      0.09,
      P.red,
      6,
    )
    for (const [i, x] of [-w / 4, w / 4].entries())
      m.at({ x, y: 0.4 }, () => {
        const color = [P.teal, P.yellow][i]
        m.ball([0, 0.36, 0], [0.5, 0.36, 1.1], color, 10, 6)
        m.lying([0, 0.7, 0], [0.6, 1.3], 0x5a3a28)
        for (const z of [-0.8, 0.8])
          m.rod(
            [
              [0, 0.5, z],
              [0, 2.2, 0],
            ],
            0.02,
            P.steel,
            4,
          )
      })
    void seed
  },
  generator({ m, shine }, w, d) {
    m.with({ gloss: 0.5 }, () =>
      m.box([0, 0.12, 0], [w, 0.9, d], 0x7a8a5a, { soft: 0.07 }),
    )
    for (let i = 0; i < 6; i += 1)
      m.box([-w * 0.3 + i * 0.13, 0.35, d / 2], [0.06, 0.45, 0.03], P.dark, {
        soft: 0,
      })
    m.post([w * 0.32, 1, -d * 0.2], 0.07, 0.6, P.iron)
    m.with({ glow: 3, channel: "dying" }, () =>
      m.ball([w * 0.3, 0.85, d / 2], [0.05, 0.05, 0.04], 0x6aff8a, 6, 4),
    )
    m.rod(
      [
        [-w / 2, 0.2, 0.2],
        [-w / 2 - 0.6, 0.03, 0.5],
        [-w / 2 - 1.8, 0.03, 0.3],
        [-w / 2 - 3, 0.03, 0.9],
      ],
      0.035,
      P.rubber,
      5,
    )
    shine([w * 0.3, 0.9, d / 2 + 0.2], 0x6aff8a, 0.5, 2, { channel: "dying" })
  },
  slide({ m }, w, d) {
    m.with({ gloss: 1 }, () =>
      m.patch(
        [
          [w / 2, 0.16, d / 4],
          [w / 2, 0.16, -d / 4],
          [-w * 0.24, 1.5, -d / 4],
          [-w * 0.24, 1.5, d / 4],
        ],
        0xb9c4d4,
      ),
    )
    for (const z of [-d / 4, d / 4]) {
      m.rod(
        [
          [w / 2, 0.24, z],
          [-w * 0.24, 1.66, z],
          [-w * 0.42, 1.66, z],
        ],
        0.05,
        P.red,
        5,
      )
      m.rod(
        [
          [-w * 0.3, 1.5, z],
          [-w / 2, 0, z],
        ],
        0.045,
        P.red,
        5,
      )
      m.rod(
        [
          [-w * 0.24, 1.5, z],
          [-w * 0.24, 0, z],
        ],
        0.045,
        P.red,
        5,
      )
    }
    for (let i = 1; i < 6; i += 1)
      m.rod(
        [
          [-w / 2 + (i / 6) * w * 0.2, i * 0.25, -d / 4],
          [-w / 2 + (i / 6) * w * 0.2, i * 0.25, d / 4],
        ],
        0.03,
        P.cream,
        4,
      )
  },
  roundabout({ m }, w) {
    m.with({ layer: "planks" }, () =>
      m.lathe(
        [0, 0.16, 0],
        [
          [w / 2, 0],
          [w / 2, 0.09],
          [0, 0.1],
        ],
        (_, side) => (Math.floor(side / 2) % 2 ? P.yellow : P.teal),
        16,
      ),
    )
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * 2 * Math.PI + 0.3
      const [x, z] = [Math.sin(a) * w * 0.42, Math.cos(a) * w * 0.42]
      m.rod(
        [
          [x, 0.24, z],
          [x, 0.8, z],
          [0, 0.8, 0],
        ],
        0.035,
        P.red,
        5,
      )
    }
    m.post([0, 0.2, 0], 0.07, 0.65, P.red)
  },
  seesaw({ m }, w) {
    m.box([0, 0, 0], [0.3, 0.4, 0.4], P.green, { soft: 0.08 })
    m.at({ y: 0.42 }, () => {
      const [l, r] = [-w / 2, w / 2]
      m.with({ layer: "planks" }, () =>
        m.rod(
          [
            [l, -0.3, 0],
            [r, 0.34, 0],
          ],
          0.1,
          P.yellow,
          4,
        ),
      )
      m.rod(
        [
          [l * 0.74, -0.2, 0],
          [l * 0.74, 0.12, 0],
        ],
        0.03,
        P.red,
      )
      m.rod(
        [
          [r * 0.74, 0.26, 0],
          [r * 0.74, 0.58, 0],
        ],
        0.03,
        P.red,
      )
    })
  },
  sandpit({ m }, w, d) {
    m.with({ layer: "gravel" }, () =>
      m.box([0, 0, 0], [w - 0.2, 0.14, d - 0.2], 0xe0c288, { soft: 0.03 }),
    )
    m.with({ layer: "planks" }, () => {
      for (const z of [-1, 1])
        m.box([0, 0, z * (d / 2 - 0.09)], [w, 0.26, 0.18], 0xa87a48)
      for (const x of [-1, 1])
        m.box([x * (w / 2 - 0.09), 0, 0], [0.18, 0.26, d], 0xa87a48)
    })
    // A castle, with a moat and a vacancy
    for (const [x, z] of [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3],
    ])
      m.lathe(
        [x, 0.13, z],
        [
          [0.2, 0],
          [0.14, 0.4],
          [0, 0.42],
        ],
        0xe9d09a,
        9,
      )
    m.box([0, 0.13, 0], [0.6, 0.24, 0.6], 0xe0c288)
    m.rod(
      [
        [0.3, 0.5, 0.3],
        [0.3, 0.9, 0.3],
      ],
      0.015,
      P.oak,
    )
    m.flap([0.3, 0.9, 0.3], [0.3, 0.72, 0.3], [0.56, 0.8, 0.3], P.red)
    m.lathe(
      [w * 0.32, 0.13, d * 0.2],
      [
        [0.12, 0],
        [0.16, 0.24],
        [0, 0.2],
      ],
      P.blue,
      9,
    )
  },
}
