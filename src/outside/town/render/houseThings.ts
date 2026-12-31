import type { HouseId, ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, type Tools } from "./building"
import type { Vec } from "./mason"
import { pan } from "./pans"
import { chair, crate, suitcase, table, type Make } from "./streetThings"

/* What stands in the houses: see streetThings.ts. */

const P = PAINT

/** What lies in shelves, by whose they are: something small that stands at `at`. */
const goods = (tools: Tools, at: Vec, seed: number, house?: HouseId) => {
  const { m } = tools
  const [x, y, z] = at
  switch (house) {
    case "workshop":
      return mess(seed) > 0.25 ? pan(tools, at, seed) : undefined
    default:
      return m.box(
        [x, y, z],
        [0.07 + mess(seed) * 0.06, 0.24, 0.2],
        pick([0x8a3a34, 0x3f6656, 0x4a5a86, 0xb08a4a], seed),
        { soft: 0 },
      )
  }
}

const shelf: Make = (tools, w, d, seed, house) => {
  const { m } = tools
  const isIsland = d > 1 && w > 1
  const color = 0x94643a
  const high = isIsland ? 1.05 : 1.62
  m.with({ layer: "planks" }, () => {
    if (!isIsland)
      m.box(
        [0, 0, -d / 2 + 0.03],
        [w, high, 0.05],
        mixed(color, 0x201820, 0.35),
        { soft: 0 },
      )
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
      m.box([x, 0, 0], [0.06, high, d], color, { soft: 0.01 })
  })
  const boards = isIsland ? [0.14, 0.58, 1] : [0.12, 0.6, 1.08]
  for (const [level, y] of boards.entries()) {
    m.with({ layer: "planks" }, () =>
      m.box([0, y - 0.05, 0], [w, 0.05, d - 0.04], color, { soft: 0 }),
    )
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.24) {
      const own = seed + level * 17 + x * 31
      // Somebody has been here before.
      if (mess(own) < 0.24) continue
      goods(tools, [x, y, d * 0.1 + (isIsland ? d * 0.2 : 0)], own, house)
      if (isIsland) goods(tools, [x, y, -d * 0.2], own + 4, house)
    }
  }
  m.with({ layer: "planks" }, () =>
    m.box([0, high, 0], [w + 0.04, 0.05, d + 0.02], color, { soft: 0.01 }),
  )
}

const laidTable: Make = (tools, w, d, seed, house) => {
  const { m, shine } = tools
  const isRound = Math.abs(w - d) < 0.3
  if (!isRound) {
    table(tools, w, d, 0x9a6a3e)
    for (let i = 0; i < 5; i += 1)
      goods(
        tools,
        [
          (mess(seed + i) - 0.5) * (w - 0.4),
          0.72,
          (mess(seed + i + 5) - 0.5) * (d - 0.4),
        ],
        seed + i,
        house,
      )
    return
  }
  const r = Math.min(w, d) / 2
  m.post([0, 0, 0], 0.06, 0.7, P.iron)
  m.lathe(
    [0, 0, 0],
    [
      [0.3, 0],
      [0.26, 0.05],
      [0, 0.06],
    ],
    P.iron,
    9,
  )
  // The cloth hangs down all around.
  m.lathe(
    [0, 0.4, 0],
    [
      [r + 0.05, 0],
      [r * 0.96, 0.32],
      [r * 0.9, 0.35],
      [0, 0.35],
    ],
    pick([0xf6efe2, 0xf0d8c4], seed),
    16,
  )
  for (const [i, turn] of [0.3, 1.9, 2.8].entries()) {
    if (mess(seed + i) < 0.25) continue
    const a = (turn * Math.PI) / 2
    chair(
      tools,
      [Math.sin(a) * (r + 0.24), 0, Math.cos(a) * (r + 0.24)],
      turn + 2 + (mess(seed + i) - 0.5) * 0.5,
      0x7c5236,
      mess(seed + i + 7) > 0.85,
    )
    m.with({ gloss: 0.8 }, () =>
      m.lathe(
        [Math.sin(a) * r * 0.55, 0.75, Math.cos(a) * r * 0.55],
        [
          [0.08, 0],
          [0.13, 0.02],
          [0, 0.021],
        ],
        P.white,
        9,
      ),
    )
  }
  // A candle that hasn't burnt down since
  m.post([0, 0.75, 0], 0.03, 0.16, P.cream, { sides: 6 })
  m.with({ glow: 4 }, () =>
    m.ball([0, 0.96, 0], [0.026, 0.05, 0.026], 0xffb648, 6, 4),
  )
  shine([0, 1.1, 0], 0xffa850, 0.7, 2.6)
}

const bed: Make = ({ m }, w, d, seed) => {
  m.with({ layer: "planks" }, () => {
    m.box([0, 0.1, 0], [w, 0.24, d], 0x7c5236, { soft: 0.03 })
    m.box([0, 0, -d / 2 + 0.05], [w, 0.86, 0.09], 0x7c5236, { soft: 0.04 })
  })
  m.box([0, 0.32, 0.02], [w - 0.08, 0.18, d - 0.14], P.white, { soft: 0.07 })
  m.box(
    [0, 0.48, d * 0.14],
    [w - 0.02, 0.08, d * 0.62],
    pick([0xa84a48, 0x4a78a0, 0x6a8a58], seed),
    { soft: 0.04 },
  )
  for (const x of [-w * 0.22, w * 0.22])
    m.ball([x, 0.54, -d * 0.32], [w * 0.2, 0.09, 0.2], P.cream, 9, 5)
}

const sofa: Make = ({ m }, w, d, seed) => {
  const color = pick([0xb0524a, 0x4f7f78, 0xc99a4a, 0x7a5a86], seed)
  m.box([0, 0.06, 0.02], [w, 0.34, d - 0.04], color, { soft: 0.08 })
  m.box([0, 0.3, -d / 2 + 0.14], [w, 0.52, 0.26], color, { soft: 0.1 })
  for (const x of [-1, 1])
    m.box(
      [x * (w / 2 - 0.12), 0.1, 0.02],
      [0.24, 0.52, d - 0.04],
      mixed(color, 0xffffff, 0.08),
      { soft: 0.09 },
    )
  const many = Math.max(1, Math.round((w - 0.5) / 0.75))
  for (let i = 0; i < many; i += 1)
    m.box(
      [((i + 0.5) / many - 0.5) * (w - 0.5), 0.36, 0.1],
      [(w - 0.5) / many - 0.03, 0.14, d - 0.36],
      mixed(color, 0xffffff, 0.16),
      { soft: 0.06 },
    )
  m.at({ x: w * 0.2, y: 0.5, z: 0, turn: 0.3 }, () =>
    m.box([0, 0, 0], [0.32, 0.28, 0.12], P.yellow, { soft: 0.05 }),
  )
}

const wardrobe: Make = ({ m }, w, d, seed) => {
  const color = pick([0x7c5236, 0x8a5a3c, 0x6a4a3a], seed)
  m.with({ layer: "planks", gloss: 0.3 }, () => {
    m.box([0, 0, 0], [w, 1.75, d], color, { soft: 0.03 })
    m.box([0, 1.73, 0.02], [w + 0.08, 0.09, d + 0.06], mixed(color, 0, 0.2), {
      soft: 0.02,
    })
  })
  const many = Math.max(2, Math.round(w / 0.55))
  for (let i = 0; i < many; i += 1) {
    const x = ((i + 0.5) / many - 0.5) * w
    // One door doesn't quite shut.
    if (i === seed % many)
      m.at({ x: x - w / many / 2, z: d / 2, turn: -0.35 }, () =>
        m.box(
          [w / many / 2, 0.12, 0],
          [w / many - 0.06, 1.5, 0.04],
          mixed(color, 0xffffff, 0.14),
          { soft: 0.02 },
        ),
      )
    else
      m.box(
        [x, 0.12, d / 2],
        [w / many - 0.06, 1.5, 0.04],
        mixed(color, 0xffffff, 0.12),
        { soft: 0.02 },
      )
    m.ball(
      [x + (i % 2 ? -1 : 1) * (w / many) * 0.3, 0.86, d / 2 + 0.05],
      [0.03, 0.03, 0.03],
      P.brass,
      6,
      4,
    )
  }
}

const oven: Make = (tools, w, d) => {
  const { m, shine } = tools
  m.with({ layer: "brick" }, () =>
    m.box([0, 0, 0], [w, 1.5, d], 0xb5664a, {
      soft: 0.05,
    }),
  )
  m.box([0, 1.5, 0], [w + 0.08, 0.1, d + 0.06], 0xd8c4a8, { soft: 0.03 })
  m.with({ glow: 2.2 }, () =>
    m.box([0, 0.55, d / 2], [w * 0.5, 0.4, 0.04], 0xff7a2c, { soft: 0 }),
  )
  m.box([0, 0.96, d / 2 + 0.02], [w * 0.6, 0.09, 0.08], P.iron)
  m.box([0, 0.46, d / 2 + 0.1], [w * 0.6, 0.06, 0.26], P.iron)
  shine([0, 0.8, d / 2 + 0.4], 0xff7a2c, 1.2, 3.6)
}

const vending: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  const color = pick([0xc8433a, 0x3f7fb0], seed)
  m.with({ gloss: 0.7 }, () =>
    m.box([0, 0, 0], [w, 1.75, d], color, { soft: 0.07 }),
  )
  m.with({ glow: 1.7, channel: "neon" }, () =>
    m.box([-w * 0.1, 0.62, d / 2], [w * 0.62, 0.92, 0.03], 0xd4f4ff, {
      soft: 0,
    }),
  )
  for (let row = 0; row < 3; row += 1)
    for (let i = 0; i < 4; i += 1)
      if (mess(seed + row * 4 + i) > 0.2)
        m.box(
          [-w * 0.32 + i * w * 0.15, 0.66 + row * 0.3, d / 2 + 0.02],
          [0.09, 0.2, 0.05],
          pick(COLORFUL, seed + row * 5 + i),
          { soft: 0.02 },
        )
  m.box([w * 0.36, 0.9, d / 2 + 0.01], [0.12, 0.3, 0.04], P.dark)
  m.box([-w * 0.1, 0.2, d / 2 + 0.01], [w * 0.6, 0.2, 0.04], P.dark)
  shine([0, 1.1, d / 2 + 0.4], 0xbfeaff, 1.1, 3.8, { channel: "neon" })
}

export const HOUSE_THINGS: Readonly<Partial<Record<ThingKind, Make>>> = {
  shelf,
  table: laidTable,
  cot: bed,
  sofa,
  wardrobe,
  cupboard: (tools, w, d, seed) => wardrobe(tools, w, d, seed),
  oven,
  machine: vending,
  till({ m }, w, d) {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [w, 0.8, d], 0x8a5a38, { soft: 0.03 }),
    )
    m.with({ gloss: 1 }, () => {
      m.box([0, 0.8, -0.04], [w * 0.8, 0.26, d * 0.7], P.brass, { soft: 0.05 })
      m.box([0, 1.06, -0.12], [w * 0.7, 0.2, d * 0.3], P.brass, { soft: 0.05 })
    })
    m.with({ glow: 0.8 }, () =>
      m.box([0, 1.1, 0.0], [w * 0.5, 0.11, 0.05], 0xfff2c8, { soft: 0 }),
    )
    for (let i = 0; i < 9; i += 1)
      m.ball(
        [
          -0.16 + (i % 3) * 0.16,
          1.02 - Math.floor(i / 3) * 0.055,
          0.12 + Math.floor(i / 3) * 0.05,
        ],
        [0.04, 0.03, 0.035],
        P.white,
        6,
        4,
      )
    // Its drawer is out.
    m.box([0, 0.72, d / 2 + 0.06], [w * 0.7, 0.09, 0.24], 0x5c3a24, {
      soft: 0.01,
    })
  },
  sack({ m }, w, d, seed) {
    for (let i = 0; i < 3; i += 1) {
      const [x, z] = [(i - 1) * w * 0.3, i === 1 ? -d * 0.12 : d * 0.1]
      m.ball([x, 0.28, z], [w * 0.24, 0.32, d * 0.36], 0xdcc8a0, 9, 6)
      m.ball([x, 0.6, z], [0.09, 0.1, 0.09], 0xc9b48a, 6, 4)
    }
    m.lying([0, 0.012, d * 0.6], [w * 0.9, 0.4], 0xf6f0e0, mess(seed))
  },
  piano({ m }, w, d) {
    m.with({ gloss: 1 }, () => {
      m.box([0, 0, -d * 0.12], [w, 1.12, d * 0.62], 0x3a2430, { soft: 0.05 })
      m.box([0, 0.6, d * 0.26], [w, 0.12, d * 0.36], 0x3a2430, { soft: 0.03 })
    })
    m.box([0, 0.72, d * 0.3], [w - 0.2, 0.03, d * 0.2], P.white, { soft: 0 })
    for (let i = 0; i < 14; i += 1)
      if (i % 7 !== 2 && i % 7 !== 6)
        m.box(
          [(i / 14 - 0.46) * (w - 0.2), 0.75, d * 0.26],
          [0.05, 0.02, d * 0.12],
          P.dark,
          { soft: 0 },
        )
    m.lathe(
      [0, 0, d * 0.75],
      [
        [0.2, 0.4],
        [0.22, 0.46],
        [0, 0.48],
      ],
      0x8a3a34,
      10,
    )
    m.post([0, 0, d * 0.75], 0.05, 0.42, P.iron)
  },
  fridge({ m }, w, d) {
    m.with({ gloss: 0.8 }, () =>
      m.box([0, 0, 0], [w, 1.7, d], 0xe4ece8, { soft: 0.08 }),
    )
    m.box([w * 0.36, 0.7, d / 2 + 0.02], [0.05, 0.5, 0.05], P.steel)
    m.lying([0, 1.702, 0], [w * 0.7, d * 0.6], 0xf4f8f4)
    // Something holds a note on it: whose it is that is eaten
    m.box([-w * 0.12, 1, d / 2], [0.24, 0.3, 0.02], P.yellow, { soft: 0 })
  },
  trolley(tools, w, d, seed) {
    const { m } = tools
    const [long, wide, turn] = w >= d ? [w, d, 0] : [d, w, 1]
    m.at({ turn }, () => {
      m.with({ gloss: 1 }, () => {
        m.box([0, 0.2, 0], [long, 0.08, wide * 0.8], P.brass, { soft: 0.03 })
        for (const x of [-1, 1]) {
          for (const z of [-1, 1])
            m.ball(
              [x * long * 0.38, 0.1, z * wide * 0.3],
              [0.09, 0.1, 0.05],
              P.rubber,
              7,
              5,
            )
          m.rod(
            [
              [x * (long / 2 - 0.05), 0.24, 0],
              [x * (long / 2 - 0.05), 1.3, 0],
              [x * long * 0.3, 1.6, 0],
              [0, 1.68, 0],
            ],
            0.03,
            P.brass,
            6,
          )
        }
      })
      suitcase(tools, [-long * 0.2, 0.28, 0], pick(COLORFUL, seed), {
        isFlat: true,
      })
      suitcase(tools, [long * 0.2, 0.28, 0], pick(COLORFUL, seed + 1), {
        turn: 1,
      })
      suitcase(tools, [-long * 0.18, 0.53, 0], 0x9a5a34, {
        isFlat: true,
        turn: 0.2,
      })
    })
  },
  crates(tools, w, d, seed) {
    const size = Math.min(w, d) * 0.56
    crate(tools, [-w / 2 + size / 2, 0, -d / 2 + size / 2], size, seed)
    crate(
      tools,
      [w / 2 - size / 2, 0, -d / 2 + size / 2 + 0.05],
      size,
      seed + 1,
    )
    crate(
      tools,
      [w / 2 - size / 2 - 0.1, 0, d / 2 - size / 2],
      size * 0.86,
      seed + 2,
    )
    crate(
      tools,
      [-w * 0.1, size * 0.86, -d / 2 + size / 2],
      size * 0.8,
      seed + 3,
    )
  },
}
