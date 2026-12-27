import type { HouseId, ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { COLORFUL, mess, PAINT, pick, WARM, type Tools } from "./building"
import type { Vec } from "./mason"

/*
 * What stands in the streets. Each is made round the middle of what it covers, `w` wide and
 * `d` deep, with its front to the south.
 */

export type Make = (
  tools: Tools,
  w: number,
  d: number,
  seed: number,
  /** Of which house it is, for what lies on it to belong there. */
  house?: HouseId,
) => void

const P = PAINT

/** A suitcase that stands, or lies if it is `flat`. */
export const suitcase = (
  { m }: Tools,
  [x, y, z]: Vec,
  color: number,
  { size = 1, turn = 0, isFlat = false } = {},
) =>
  m.at({ x, y, z, turn, size }, () => {
    const [w, h, d] = isFlat ? [0.7, 0.24, 0.5] : [0.7, 0.5, 0.24]
    m.with({ gloss: 0.4 }, () =>
      m.box([0, 0, 0], [w, h, d], color, { soft: 0.06 }),
    )
    const dark = mixed(color, 0x1a1420, 0.45)
    for (const side of [-0.2, 0.2])
      m.box([side, -0.002, 0], [0.07, h + 0.012, d + 0.016], dark, {
        soft: 0.02,
      })
    if (isFlat) m.box([0, h * 0.4, d / 2 + 0.02], [0.2, 0.05, 0.05], P.brass)
    else
      m.rod(
        [
          [-0.1, h, 0],
          [-0.08, h + 0.09, 0],
          [0.08, h + 0.09, 0],
          [0.1, h, 0],
        ],
        0.02,
        dark,
        4,
      )
  })

/** A heap of them, on so much ground. */
const luggage = (
  tools: Tools,
  w: number,
  d: number,
  seed: number,
  many = 5,
) => {
  for (let i = 0; i < many; i += 1) {
    const isUp = i >= Math.ceil(many * 0.6)
    suitcase(
      tools,
      [
        (mess(seed + i) - 0.5) * Math.max(0, w - 0.7),
        isUp ? 0.25 + (i % 2) * 0.24 : 0,
        (mess(seed + i + 9) - 0.5) * Math.max(0, d - 0.4),
      ],
      pick([...COLORFUL, 0x9a5a34, 0x7a4a5c], seed + i * 3),
      { isFlat: isUp || i === 0, turn: mess(seed + i * 5) * 0.7 - 0.35 },
    )
  }
}

const table = (
  { m }: Tools,
  w: number,
  d: number,
  color: number,
  high = 0.72,
) => {
  m.with({ layer: "planks", gloss: 0.4 }, () =>
    m.box([0, high - 0.07, 0], [w, 0.07, d], color, { soft: 0.02 }),
  )
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      m.box(
        [x * (w / 2 - 0.08), 0, z * (d / 2 - 0.08)],
        [0.08, high - 0.06, 0.08],
        mixed(color, 0, 0.3),
        { soft: 0 },
      )
}
const bottle = ({ m }: Tools, at: Vec, color: number, size = 1) =>
  m.with({ gloss: 1 }, () =>
    m.at({ x: at[0], y: at[1], z: at[2], size }, () =>
      m.lathe(
        [0, 0, 0],
        [
          [0.05, 0],
          [0.055, 0.14],
          [0.02, 0.2],
          [0.02, 0.27],
          [0, 0.28],
        ],
        color,
        7,
      ),
    ),
  )
export const chair = (
  { m }: Tools,
  at: Vec,
  turn: number,
  color: number,
  isDown = false,
) =>
  m.at({ x: at[0], y: at[1], z: at[2], turn }, () => {
    m.at(isDown ? { y: 0.2, size: 1 } : {}, () => {
      const seat = isDown ? 0.05 : 0.4
      m.box([0, seat, 0], [0.4, 0.05, 0.4], color, { soft: 0.02 })
      m.box([0, seat + 0.05, -0.18], [0.4, isDown ? 0.05 : 0.42, 0.05], color, {
        soft: 0.02,
      })
      if (isDown) return
      for (const x of [-0.16, 0.16])
        for (const z of [-0.16, 0.16])
          m.box([x, 0, z], [0.04, 0.4, 0.04], color, { soft: 0 })
    })
  })

const wheelAt = ({ m }: Tools, [x, y, z]: Vec, r: number, wide = 0.2) =>
  m.at({ x, y, z }, () => {
    const at = (i: number, by: number): Vec => {
      const a = (i / 10) * 2 * Math.PI
      return [Math.sin(a) * by, r + Math.cos(a) * by, 0]
    }
    for (let i = 0; i < 10; i += 1) {
      const [a, b, c, e] = [at(i, r), at(i + 1, r), at(i, 0), at(i + 1, 0)]
      const out = (v: Vec, by: number): Vec => [v[0], v[1], by]
      m.patch(
        [
          out(a, wide / 2),
          out(c, wide / 2),
          out(e, wide / 2),
          out(b, wide / 2),
        ],
        i % 2 ? 0x8a8f9c : 0x7c818f,
      )
      m.patch(
        [
          out(a, -wide / 2),
          out(a, wide / 2),
          out(b, wide / 2),
          out(b, -wide / 2),
        ],
        P.rubber,
      )
    }
  })

/** A round old car, along z, with its nose to the south. */
export const car: Make = (tools, w, d, seed) => {
  const { m } = tools
  // Those that stand across have their sides changed.
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = pick(
    [0xc85a48, 0x5a8fb0, 0xe0b450, 0x7da678, 0xe8dcc4, 0x8a5a78],
    seed,
  )
  m.with({ gloss: 0.8 }, () => {
    m.box([0, 0.24, 0], [wide, 0.46, long], color, { soft: 0.16 })
    m.box([0, 0.66, -long * 0.07], [wide * 0.84, 0.44, long * 0.5], color, {
      soft: 0.15,
    })
    m.box([0, 0.22, long / 2 - 0.02], [wide * 0.94, 0.12, 0.12], P.steel, {
      soft: 0.04,
    })
    m.box([0, 0.22, -long / 2 + 0.02], [wide * 0.94, 0.12, 0.12], P.steel, {
      soft: 0.04,
    })
  })
  const glass = 0x26304c
  m.with({ gloss: 1 }, () => {
    m.box([0, 0.72, -long * 0.07], [wide * 0.86, 0.27, long * 0.4], glass, {
      soft: 0.03,
    })
    m.box([0, 0.72, -long * 0.07], [wide * 0.66, 0.27, long * 0.515], glass, {
      soft: 0.03,
    })
  })
  for (const x of [-1, 1]) {
    for (const z of [-0.31, 0.31])
      m.at({ x: x * (wide / 2 - 0.08), z: z * long, turn: x }, () =>
        wheelAt(tools, [0, 0, 0], 0.27, 0.2),
      )
    m.ball(
      [x * wide * 0.34, 0.5, long / 2 - 0.03],
      [0.12, 0.12, 0.07],
      0xf6eecb,
      8,
      5,
    )
    m.with({ glow: seed % 5 < 1 ? 0.8 : 0 }, () =>
      m.box([x * wide * 0.36, 0.42, -long / 2], [0.16, 0.1, 0.06], 0xc23a30),
    )
  }
  // Somebody has packed it, and then gone on foot.
  if (mess(seed + 4) > 0.4) {
    m.rod(
      [
        [-wide * 0.3, 1.12, -long * 0.2],
        [-wide * 0.3, 1.12, long * 0.06],
      ],
      0.02,
      P.iron,
      4,
    )
    suitcase(tools, [0, 1.11, -long * 0.12], pick(COLORFUL, seed + 8), {
      isFlat: true,
    })
    if (mess(seed + 5) > 0.5)
      suitcase(tools, [0.05, 1.35, -long * 0.1], pick(COLORFUL, seed + 2), {
        isFlat: true,
        turn: 0.2,
      })
  }
}

const van: Make = (tools, w, d, seed) => {
  const { m } = tools
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const color = pick([0xe8e0cc, 0x6c93a8, 0xc9705a], seed)
  m.with({ gloss: 0.7 }, () => {
    m.box([0, 0.3, -long * 0.1], [wide, 1.5, long * 0.78], color, {
      soft: 0.14,
    })
    m.box([0, 0.3, long * 0.36], [wide * 0.96, 0.7, long * 0.27], color, {
      soft: 0.14,
    })
    m.box(
      [0, 0.5, -long * 0.1],
      [wide + 0.02, 0.18, long * 0.76],
      mixed(color, P.red, 0.7),
      { soft: 0 },
    )
  })
  m.with({ gloss: 1 }, () => {
    m.patch(
      [
        [-wide * 0.42, 1.02, long * 0.4],
        [wide * 0.42, 1.02, long * 0.4],
        [wide * 0.38, 1.6, long * 0.296],
        [-wide * 0.38, 1.6, long * 0.296],
      ],
      0x26304c,
    )
    m.box([0, 1.1, long * 0.18], [wide + 0.02, 0.4, 0.6], 0x26304c, {
      soft: 0.02,
    })
  })
  for (const x of [-1, 1]) {
    for (const z of [-0.3, 0.33])
      m.at({ x: x * (wide / 2 - 0.08), z: z * long, turn: x }, () =>
        wheelAt(tools, [0, 0, 0], 0.32, 0.22),
      )
    m.ball(
      [x * wide * 0.36, 0.62, long / 2],
      [0.13, 0.13, 0.06],
      0xf6eecb,
      8,
      5,
    )
  }
}

/** Shapes that are longer the other way stand turned already. */
const alongZ =
  (make: Make): Make =>
  (tools, w, d, seed) =>
    w > d
      ? tools.m.at({ turn: 1 }, () => make(tools, d, w, seed))
      : make(tools, w, d, seed)

const tree: Make = ({ m }, _w, _d, seed) => {
  const high = 2.3 + mess(seed) * 0.8
  m.with({ layer: "planks" }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [0.36, 0],
        [0.22, 0.25],
        [0.17, high * 0.6],
        [0.1, high + 0.3],
      ],
      P.bark,
      8,
    )
  })
  const leaf = pick([0x5b8a48, 0x7a8f3e, 0xb07a34, 0x4f7f5a], seed + 1)
  for (let i = 0; i < 7; i += 1) {
    const a = i * 2.4
    const out = i === 0 ? 0 : 0.62
    const r = 0.78 + mess(seed + i) * 0.35
    m.ball(
      [
        Math.sin(a) * out,
        high + 0.35 + (i === 0 ? 0.6 : mess(seed + i + 4) * 0.6),
        Math.cos(a) * out,
      ],
      ...([
        [r, r * 0.8, r],
        mixed(leaf, 0x223a34, mess(seed + i * 3) * 0.4),
        8,
        6,
      ] as const),
    )
  }
}

/** Leaves in a box, cut straight, more or less. */
const hedge: Make = ({ m }, w, d, seed) => {
  m.with({ layer: "grass" }, () => {
    m.box([0, 0, 0], [w, 0.72, d], P.bush, { soft: 0.18, top: 0x4b7c4a })
    const many = Math.ceil((w + d) * 1.3)
    for (let i = 0; i < many; i += 1)
      m.ball(
        [
          (mess(seed + i) - 0.5) * (w - 0.3),
          0.6,
          (mess(seed + i + 70) - 0.5) * (d - 0.3),
        ],
        [0.28, 0.2, 0.28],
        ...([mixed(0x4b7c4a, 0x2f5a3c, mess(seed + i + 5)), 6, 4] as const),
      )
  })
}

const pickets: Make = ({ m }, w, d, seed) => {
  const [long, turn] = w > d ? [w, 0] : [d, 1]
  m.at({ turn }, () => {
    const color = 0xcfc2a6
    for (const y of [0.24, 0.6])
      m.box([0, y, 0], [long, 0.08, 0.06], color, { soft: 0 })
    const many = Math.round(long / 0.34)
    for (let i = 0; i < many; i += 1) {
      // Here and there one is missing.
      if (mess(seed + i * 3) > 0.94) continue
      const x = ((i + 0.5) / many - 0.5) * long
      const tall = 0.82 + mess(seed + i) * 0.08
      m.box(
        [x, 0, 0.05],
        [0.17, tall, 0.04],
        mixed(color, 0x8a7a66, mess(seed + i + 1) * 0.5),
        { soft: 0.015 },
      )
      m.flap(
        [x - 0.085, tall, 0.06],
        [x + 0.085, tall, 0.06],
        [x, tall + 0.1, 0.06],
        color,
      )
    }
  })
}
const lowWall: Make = ({ m }, w, d) =>
  m.with({ layer: "slabs" }, () => {
    m.box([0, 0, 0], [w, 0.62, d * 0.8], 0x9b93a0, { soft: 0.03 })
    m.box([0, 0.6, 0], [w, 0.12, d + 0.06], 0xb9b0b8, { soft: 0.05 })
  })
const railing: Make = ({ m }, w, d) => {
  const [long, turn] = w > d ? [w, 0] : [d, 1]
  m.at({ turn }, () => {
    for (const y of [0.15, 0.85])
      m.box([0, y, 0], [long, 0.05, 0.05], P.iron, { soft: 0 })
    for (let x = -long / 2; x <= long / 2; x += 0.3)
      m.post([x, 0, 0], 0.022, 0.98, P.iron, { sides: 5 })
  })
}
const bench: Make = ({ m }, w, d) => {
  const [long, deep, turn] = w >= d ? [w, d, 0] : [d, w, 1]
  m.at({ turn }, () => {
    for (const x of [-long / 2 + 0.2, long / 2 - 0.2])
      m.box([x, 0, 0], [0.09, 0.42, deep * 0.8], P.iron, { soft: 0.02 })
    m.with({ layer: "planks", gloss: 0.5 }, () => {
      for (const z of [-0.2, 0, 0.2])
        m.box([0, 0.4, z], [long, 0.06, 0.17], 0x8e6a42, { soft: 0.02 })
      for (const y of [0.58, 0.78])
        m.box([0, y, -deep * 0.42], [long, 0.15, 0.06], 0x8e6a42, {
          soft: 0.02,
        })
    })
  })
}
const bin: Make = ({ m }, w, d, seed) => {
  const color = pick([0x5f7f74, 0x6f7688, 0x7a6a58], seed)
  m.lathe(
    [0, 0, 0],
    [
      [w * 0.36, 0],
      [w * 0.44, 0.7],
      [w * 0.48, 0.72],
      [w * 0.46, 0.8],
      [0, 0.94],
    ],
    color,
    10,
  )
  m.box([0, 0.9, 0], [0.16, 0.06, 0.05], P.iron)
  if (mess(seed + 1) > 0.5) {
    m.ball([w * 0.55, 0.18, d * 0.2], [0.24, 0.2, 0.22], 0x2e3040, 7, 5)
    m.ball([w * 0.3, 0.14, d * 0.6], [0.18, 0.16, 0.18], 0x373a4c, 7, 5)
  }
}
export const crate = ({ m }: Tools, at: Vec, size: number, seed: number) =>
  m.at({ x: at[0], y: at[1], z: at[2], turn: (mess(seed) - 0.5) * 0.3 }, () => {
    m.with({ layer: "planks" }, () => {
      m.box([0, 0, 0], [size, size * 0.86, size], 0x9c7242, { soft: 0.02 })
      for (const y of [0, size * 0.74]) {
        m.box([0, y, size / 2], [size + 0.03, 0.1, 0.05], 0xc4955a, {
          soft: 0.01,
        })
        m.box([size / 2, y, 0], [0.05, 0.1, size + 0.03], 0xc4955a, {
          soft: 0.01,
        })
      }
    })
  })
const crates: Make = (tools, w, d, seed) => {
  const size = Math.min(w, d) * 0.6
  crate(tools, [-w / 2 + size / 2, 0, -d / 2 + size / 2], size, seed)
  crate(tools, [w / 2 - size / 2, 0, -d / 2 + size / 2 + 0.05], size, seed + 1)
  crate(
    tools,
    [w / 2 - size / 2 - 0.1, 0, d / 2 - size / 2],
    size * 0.86,
    seed + 2,
  )
  if (d > 1.1)
    crate(
      tools,
      [-w * 0.1, size * 0.86, -d / 2 + size / 2],
      size * 0.8,
      seed + 3,
    )
}
const barrels: Make = ({ m }, w, d) => {
  const r = Math.min(w, d) / 4
  const barrel = (x: number, z: number) => {
    m.with({ layer: "planks" }, () =>
      m.lathe(
        [x, 0, z],
        [
          [r * 0.86, 0],
          [r * 1.05, 0.4],
          [r * 0.86, 0.82],
          [0, 0.82],
        ],
        0x8a5f38,
        11,
      ),
    )
    for (const y of [0.14, 0.62])
      m.lathe(
        [x, y, z],
        [
          [r * 1, 0],
          [r * 1.02, 0.07],
        ],
        P.iron,
        11,
      )
  }
  barrel(-r, -r)
  barrel(r, -r * 0.8)
  barrel(0, r)
}

const booth: Make = ({ m, shine }, w) => {
  m.box([0, 0, 0], [w, 0.14, w], 0x7c2824)
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      m.box(
        [(x * (w - 0.12)) / 2, 0.1, (z * (w - 0.12)) / 2],
        [0.12, 2.1, 0.12],
        P.red,
        { soft: 0.02 },
      )
  m.box([0, 2.15, 0], [w + 0.06, 0.24, w + 0.06], P.red, { soft: 0.08 })
  m.with({ glow: 1.3 }, () => {
    m.box([0, 1.98, w / 2], [w * 0.74, 0.17, 0.04], 0xffeec2, { soft: 0 })
    m.box([w / 2, 1.98, 0], [0.04, 0.17, w * 0.74], 0xffeec2, { soft: 0 })
  })
  m.box([0, 0.1, -w / 2 + 0.06], [w, 2, 0.05], 0xa8322c, { soft: 0 })
  m.box([-0.1, 1, -w / 2 + 0.2], [0.34, 0.5, 0.2], P.dark)
  // Its receiver hangs down.
  m.rod(
    [
      [0.05, 1.25, -0.2],
      [0.2, 0.9, 0],
      [0.24, 0.62, 0.05],
    ],
    0.015,
    P.dark,
    4,
  )
  m.box([0.24, 0.5, 0.05], [0.07, 0.2, 0.07], P.dark)
  shine([0, 1.9, 0.1], 0xffe6b0, 1, 4)
}

/** The long table of the party, laid for many. Along x. */
const longTable = (tools: Tools, long: number, wide: number, seed: number) => {
  const { m } = tools
  m.box([0, 0.66, 0], [long, 0.05, wide], 0xf0e6d4, { soft: 0.02 })
  for (let x = -long / 2 + 0.3; x < long / 2; x += 1.6)
    for (const z of [-0.4, 0.4])
      m.box([x, 0, z], [0.07, 0.66, 0.07], P.oak, { soft: 0 })
  // The cloth hangs down on both sides, in checks.
  const many = Math.round(long / 0.4)
  for (let i = 0; i < many; i += 1) {
    const [a, b] = [i, i + 1].map((each) => (each / many - 0.5) * long)
    const own = i % 2 ? 0xf6efe2 : 0xc9524a
    m.patch(
      [
        [a, 0.36, wide / 2 + 0.02],
        [b, 0.36, wide / 2 + 0.02],
        [b, 0.72, wide / 2 + 0.02],
        [a, 0.72, wide / 2 + 0.02],
      ],
      own,
    )
    m.with({ gloss: 0 }, () =>
      m.lying(
        [(a + b) / 2, 0.715, (i % 4) * 0.14 - 0.2],
        [0.38, 0.2],
        i % 2 ? 0xe0887e : 0xf6efe2,
      ),
    )
  }
  for (let i = 0; i < many; i += 1) {
    const x = ((i + 0.5) / many - 0.5) * long
    for (const z of [-0.38, 0.38]) {
      if (mess(seed + i * 2 + z) < 0.16) continue
      m.with({ gloss: 0.8 }, () => {
        m.lathe(
          [x, 0.72, z],
          [
            [0.07, 0],
            [0.13, 0.02],
            [0, 0.021],
          ],
          P.white,
          9,
        )
      })
      if (mess(seed + i + z * 9) > 0.55)
        m.ball(
          [x, 0.76, z],
          [0.07, 0.05, 0.07],
          pick([0xd8a058, 0xa85a3c, 0xe6c86a], seed + i),
          6,
          4,
        )
    }
    if (i % 3 === 1)
      bottle(
        tools,
        [x + 0.1, 0.72, mess(seed + i) * 0.2 - 0.1],
        pick([0x4f7a48, 0x8a3a34, 0xc9a24a], seed + i),
      )
    if (i % 5 === 2) {
      // A cake, of which one piece was eaten
      m.lathe(
        [x, 0.72, 0],
        [
          [0.2, 0],
          [0.2, 0.14],
          [0, 0.15],
        ],
        P.pink,
        12,
      )
      m.lathe(
        [x, 0.86, 0],
        [
          [0.21, 0],
          [0.18, 0.03],
          [0, 0.035],
        ],
        P.white,
        12,
      )
    }
  }
}

const fountain: Make = (tools, w, _d, seed) => {
  const { m, shine } = tools
  const r = w / 2
  m.with({ layer: "slabs", gloss: 0.5 }, () => {
    m.lathe(
      [0, 0, 0],
      [
        [r, 0],
        [r, 0.42],
        [r + 0.06, 0.46],
        [r + 0.04, 0.6],
        [r - 0.3, 0.6],
        [r - 0.34, 0.16],
        [0, 0.16],
      ],
      0xb0a9b4,
      24,
    )
    m.lathe(
      [0, 0.1, 0],
      [
        [0.5, 0],
        [0.34, 0.5],
        [0.26, 1.3],
        [0.9, 1.6],
        [0.98, 1.72],
        [0.86, 1.72],
        [0.2, 1.56],
        [0.16, 2.2],
        [0.5, 2.36],
        [0.54, 2.44],
        [0.1, 2.42],
        [0, 2.44],
      ],
      0xbab3bc,
      14,
    )
    // Its fish has nothing to spit.
    m.ball([0, 2.86, 0], [0.18, 0.3, 0.3], 0x8fa8a4, 9, 7)
    m.at({ y: 3.12, z: -0.1 }, () =>
      m.flap([-0.28, 0.24, 0], [0, 0, 0.05], [0.28, 0.24, 0], 0x8fa8a4),
    )
  })
  // Full of suitcases, neatly
  for (let ring = 0; ring < 2; ring += 1) {
    const many = ring === 0 ? 13 : 8
    for (let i = 0; i < many; i += 1) {
      const a = (i / many) * 2 * Math.PI + ring * 0.2
      const far = ring === 0 ? r - 0.62 : r - 1.12
      suitcase(
        tools,
        [Math.sin(a) * far, 0.16 + ring * 0.06, Math.cos(a) * far],
        pick([...COLORFUL, 0x9a5a34], seed + i * 3 + ring * 40),
        {
          ...{ turn: (a * 2) / Math.PI, size: 0.95 },
        },
      )
    }
  }
  shine([0, 0.9, 1.4], WARM, 0.5, 4, { isUnseen: true })
}

const stall =
  (cloth?: number): Make =>
  (tools, w, d, seed) => {
    const { m, shine } = tools
    const own = cloth ?? pick([P.red, P.teal, P.blue, P.green], seed)
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0.1], [w, 0.8, d - 0.4], 0x9a6d40, { soft: 0.02 }),
    )
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08])
      for (const z of [-d / 2 + 0.1, d / 2 - 0.1])
        m.post([x, 0, z], 0.045, z > 0 ? 1.95 : 2.3, 0xe8dcc0, { sides: 6 })
    const many = Math.round(w / 0.36)
    for (let i = 0; i < many; i += 1) {
      const [a, b] = [i, i + 1].map((each) => (each / many - 0.5) * (w + 0.3))
      const color = i % 2 ? 0xf6ecd4 : own
      m.patch(
        [
          [a, 1.94, d / 2 + 0.2],
          [b, 1.94, d / 2 + 0.2],
          [b, 2.36, -d / 2 - 0.1],
          [a, 2.36, -d / 2 - 0.1],
        ],
        color,
      )
      m.patch(
        [
          [a, 1.74, d / 2 + 0.21],
          [b, 1.74, d / 2 + 0.21],
          [b, 1.95, d / 2 + 0.2],
          [a, 1.95, d / 2 + 0.2],
        ],
        color,
      )
    }
    for (let i = 0; i < Math.floor(w * 3); i += 1) {
      const x = (mess(seed + i) - 0.5) * (w - 0.4)
      const z = (mess(seed + i + 30) - 0.5) * (d - 0.8) + 0.1
      if (i % 3 === 0)
        bottle(
          tools,
          [x, 0.8, z],
          pick([0x4f7a48, 0x8a3a34, 0xd8b04a], seed + i),
        )
      else
        m.ball(
          [x, 0.87, z],
          [0.1, 0.08, 0.1],
          pick([0xd8763c, 0xc94a40, 0x8cab4e, 0xe6c05a], seed + i),
          7,
          5,
        )
    }
    m.with({ glow: 2.4 }, () =>
      m.ball([0, 1.84, 0.1], [0.08, 0.1, 0.08], 0xffc878, 7, 5),
    )
    shine([0, 1.8, 0.4], 0xffbf6c, 1, 4.5)
  }
const kiosk: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  const color = pick([P.teal, P.green, P.blue], seed)
  m.with({ layer: "planks" }, () => {
    m.box([0, 0, 0], [w - 0.2, 0.95, d - 0.2], color)
    m.box([0, 0.95, -d * 0.28], [w - 0.2, 1.05, d * 0.3], color)
  })
  for (const x of [-1, 1])
    m.box([(x * (w - 0.3)) / 2, 0.95, d / 2 - 0.2], [0.12, 1.05, 0.12], P.cream)
  m.box([0, 0.92, d / 2 - 0.05], [w, 0.08, 0.4], P.cream)
  const h = 2
  m.with({ layer: "roof" }, () => {
    const c: Vec = [0, h + 0.9, 0]
    const [a, b] = [w / 2 + 0.2, d / 2 + 0.2]
    const roof = mixed(color, 0x1c2440, 0.35)
    m.patch([[-a, h, b], [a, h, b], c, c], roof)
    m.patch([[a, h, b], [a, h, -b], c, c], roof)
    m.patch([[a, h, -b], [-a, h, -b], c, c], roof)
    m.patch([[-a, h, -b], [-a, h, b], c, c], roof)
  })
  m.ball([0, h + 0.92, 0], [0.12, 0.16, 0.12], P.brass, 7, 5)
  // Papers, in rows, all of the same day
  for (let i = 0; i < 6; i += 1)
    m.at({ x: -w / 2 + 0.4 + i * 0.34, y: 0.52, z: d / 2 - 0.06 }, () => {
      m.box([0, 0, 0], [0.27, 0.36, 0.03], P.white, { soft: 0 })
      m.box([0, 0.24, 0.02], [0.2, 0.07, 0.02], P.dark, { soft: 0 })
    })
  m.with({ glow: 1.6 }, () =>
    m.box([0, 1.86, d / 2 - 0.3], [w * 0.7, 0.08, 0.1], 0xffdf9c),
  )
  shine([0, 1.7, d / 2 - 0.1], 0xffd590, 1, 5)
}

const flowerbed: Make = ({ m }, w, d, seed) => {
  m.with({ layer: "slabs" }, () =>
    m.box([0, 0, 0], [w, 0.26, d], 0xa59da6, { soft: 0.05 }),
  )
  m.with({ layer: "gravel" }, () =>
    m.box([0, 0.2, 0], [w - 0.18, 0.09, d - 0.18], 0x5d4634, { soft: 0.02 }),
  )
  for (let i = 0; i < w * d * 9; i += 1) {
    const [x, z] = [
      (mess(seed + i) - 0.5) * (w - 0.35),
      (mess(seed + i + 50) - 0.5) * (d - 0.35),
    ]
    m.ball([x, 0.36, z], [0.13, 0.12, 0.13], P.leaf, 5, 4)
    if (i % 2 === 0)
      m.ball(
        [x, 0.5, z],
        [0.075, 0.065, 0.075],
        pick([P.red, P.yellow, P.pink, P.white], seed + i),
        6,
        4,
      )
  }
}

const lounger: Make = ({ m }, w, d, seed) => {
  const color = 0xf0eadc
  for (const z of [-d * 0.3, d * 0.3])
    m.box([0, 0, z], [w * 0.8, 0.28, 0.07], P.steel, { soft: 0 })
  m.box([0, 0.27, d * 0.16], [w * 0.86, 0.06, d * 0.64], color, { soft: 0.02 })
  const s = 0.5
  m.patch(
    [
      [-w * 0.43, 0.3, -d * 0.16],
      [w * 0.43, 0.3, -d * 0.16],
      [w * 0.43, 0.3 + s, -d * 0.46],
      [-w * 0.43, 0.3 + s, -d * 0.46],
    ],
    color,
  )
  // Taken, by a towel
  const towel = pick([P.red, P.teal, P.yellow, P.blue, P.pink], seed)
  for (let i = 0; i < 5; i += 1)
    m.lying(
      [0, 0.345, -d * 0.12 + (i + 0.5) * d * 0.11],
      [w * 0.7, d * 0.11],
      i % 2 ? P.white : towel,
    )
  m.cloth(
    [-w * 0.35, 0.345, d * 0.43],
    [w * 0.35, 0.345, d * 0.43],
    0.22,
    towel,
  )
}

/** The basin of the lido, which has been dry for years. */
const pool: Make = (tools, w, d, seed) => {
  const { m } = tools
  m.with({ layer: "slabs", gloss: 0.6 }, () => {
    for (const [x, z, wide, deep] of [
      ...[
        [0, d / 2 - 0.2, w, 0.4],
        [0, -d / 2 + 0.2, w, 0.4],
      ],
      ...[
        [w / 2 - 0.2, 0, 0.4, d],
        [-w / 2 + 0.2, 0, 0.4, d],
      ],
    ])
      m.box([x, 0, z], [wide, 0.14, deep], 0xd8e4e4, { soft: 0.04 })
  })
  // It is drawn as if it went down: its bottom lies flat, and is darker by its near sides.
  m.with({ layer: "tiles", gloss: 0.3 }, () => {
    m.lying([0, 0.02, 0], [w - 0.7, d - 0.7], 0x5aa6b4)
    m.lying([0, 0.024, -d / 2 + 0.8], [w - 0.7, 0.9], 0x3f7f94)
    m.lying([-w / 2 + 0.8, 0.028, 0], [0.9, d - 0.7], 0x377388)
  })
  for (let i = 1; i < 4; i += 1)
    m.lying([0, 0.032, -d / 2 + (i * d) / 4], [w - 2.4, 0.12], 0x2b5a7c)
  // Somebody plays table tennis there, or did.
  m.at({ x: w * 0.2, z: 0.4 }, () => {
    m.box([0, 0.5, 0], [2.4, 0.06, 1.3], 0x3f7a58, { soft: 0.01 })
    m.box([0, 0.56, 0], [0.03, 0.16, 1.4], P.white, { soft: 0 })
    for (const x of [-0.9, 0.9])
      m.box([x, 0, 0], [0.08, 0.5, 1], P.iron, { soft: 0 })
    m.lathe(
      [0.7, 0.57, 0.2],
      [
        [0.12, 0],
        [0, 0.02],
      ],
      P.red,
      9,
    )
    m.ball([-0.4, 0.6, -0.2], [0.035, 0.035, 0.035], P.white, 6, 4)
  })
  // Leaves, and a rubber duck that doesn't know yet
  for (let i = 0; i < 40; i += 1)
    m.lying(
      [
        (mess(seed + i) - 0.5) * (w - 1.2),
        0.036,
        (mess(seed + i + 80) - 0.5) * (d - 1.2),
      ],
      [0.16, 0.1],
      pick([0xb07a34, 0x8a5a2c, 0x7a8f3e], i),
      mess(i) * 4,
    )
  m.at({ x: -w * 0.28, z: d * 0.1, size: 1.6 }, () => {
    m.ball([0, 0.14, 0], [0.2, 0.14, 0.15], P.yellow)
    m.ball([0.12, 0.33, 0], [0.11, 0.11, 0.11], P.yellow)
    m.ball([0.24, 0.31, 0], [0.06, 0.03, 0.05], 0xe0762c, 6, 4)
  })
  m.rod(
    [
      [w / 2 - 0.6, 0.1, -0.4],
      [w / 2 - 0.6, 0.9, -0.4],
      [w / 2 - 0.1, 0.9, -0.4],
      [w / 2 - 0.1, 0.1, -0.4],
    ],
    0.035,
    P.steel,
    6,
  )
  m.rod(
    [
      [w / 2 - 0.6, 0.1, 0.2],
      [w / 2 - 0.6, 0.9, 0.2],
      [w / 2 - 0.1, 0.9, 0.2],
      [w / 2 - 0.1, 0.1, 0.2],
    ],
    0.035,
    P.steel,
    6,
  )
}

const graveOf: Make = ({ m }, w, d, seed) => {
  const which = Math.floor(mess(seed) * 3)
  const stone = pick([0x9a97a8, 0xaaa3a0, 0x868a9a], seed + 2)
  m.at({ turn: (mess(seed + 3) - 0.5) * 0.12 }, () =>
    m.with({ layer: "slabs", gloss: 0.3 }, () => {
      m.box([0, 0, 0], [w, 0.12, d], stone)
      if (which === 0) {
        m.box([0, 0.1, 0], [w * 0.76, 0.6, 0.2], stone, { soft: 0.08 })
        m.ball([0, 0.68, 0], [w * 0.38, 0.22, 0.1], stone, 10, 6)
      } else if (which === 1) {
        m.box([0, 0.1, 0], [0.16, 0.95, 0.14], stone)
        m.box([0, 0.62, 0], [0.62, 0.16, 0.14], stone)
      } else m.box([0, 0.1, 0], [w * 0.7, 0.8, 0.22], stone, { soft: 0.12 })
    }),
  )
  // The earth before it, and now and then flowers
  m.with({ layer: "gravel" }, () =>
    m.box([0, 0, d / 2 + 0.55], [w * 0.8, 0.09, 1], 0x5f4b3a, { soft: 0.05 }),
  )
  if (mess(seed + 5) > 0.5)
    for (let i = 0; i < 4; i += 1)
      m.ball(
        [-0.15 + i * 0.1, 0.2, d / 2 + 0.3],
        [0.07, 0.07, 0.07],
        pick([P.white, P.pink, P.red], seed + i),
        6,
        4,
      )
}

const barricade: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  const [long, deep, turn] = w > d ? [w, d, 0] : [d, w, 1]
  m.at({ turn }, () => {
    const many = Math.max(1, Math.round(long / 1.5))
    for (let i = 0; i < many; i += 1) {
      const x = ((i + 0.5) / many - 0.5) * long
      const own = mess(seed + i)
      if (own < 0.35) crate(tools, [x, 0, 0], 0.85, seed + i)
      else if (own < 0.6) {
        // A wardrobe on its side
        m.with({ layer: "planks" }, () =>
          m.box([x, 0, 0], [1.4, 0.8, 0.7], 0x7c5236, { soft: 0.03 }),
        )
        m.box([x, 0.1, 0.36], [0.6, 0.6, 0.03], 0x966644)
      } else {
        m.at({ x, turn: 0.1 }, () => {
          m.box([0, 0.02, 0], [1.4, 0.24, 0.8], 0xc9bca8, { soft: 0.1 })
          m.box([0, 0.26, -0.1], [1.3, 0.24, 0.76], 0x9fb4c4, { soft: 0.1 })
        })
        chair(tools, [x + 0.2, 0.5, 0], 0.4, 0x8e5a3a)
      }
    }
    for (const y of [0.42, 0.8])
      m.at({ y, z: deep / 2 - 0.05 }, () =>
        m.with({ layer: "planks" }, () =>
          m.box([0, 0, 0], [long, 0.16, 0.07], y > 0.5 ? 0xd8a848 : 0xc4955a, {
            soft: 0.02,
          }),
        ),
      )
    // A lamp of the roadworks, that still blinks
    m.with({ glow: 3, channel: "dying" }, () =>
      m.ball(
        [long * 0.36, 1.04, deep / 2 - 0.05],
        [0.1, 0.12, 0.1],
        0xff8a2c,
        8,
        5,
      ),
    )
    shine([long * 0.36, 1.1, deep / 2 + 0.2], 0xff8a2c, 0.9, 4, {
      channel: "dying",
    })
  })
}

const pramOf: Make = ({ m }, w) => {
  m.with({ gloss: 0.5 }, () => {
    m.box([0, 0.36, 0], [w * 0.8, 0.3, 0.46], 0x3f5a7c, { soft: 0.12 })
    m.ball([-0.2, 0.66, 0], [0.26, 0.28, 0.25], 0x34496a, 9, 6)
  })
  for (const x of [-0.26, 0.26])
    for (const z of [-0.2, 0.24]) wheelAt({ m } as Tools, [x, 0, z], 0.16, 0.04)
  m.rod(
    [
      [0.36, 0.6, -0.18],
      [0.56, 0.86, -0.18],
      [0.56, 0.86, 0.18],
      [0.36, 0.6, 0.18],
    ],
    0.02,
    P.steel,
    4,
  )
}

export const STREET: Readonly<Partial<Record<ThingKind, Make>>> = {
  car: alongZ(car),
  van: alongZ(van),
  tree,
  hedge,
  fence: pickets,
  lowWall,
  railing,
  bench,
  bin,
  crates,
  barrels,
  booth,
  fountain,
  longTable: (tools, w, d, seed) =>
    w > d
      ? longTable(tools, w, d, seed)
      : tools.m.at({ turn: 1 }, () => longTable(tools, d, w, seed)),
  suitcases: (tools, w, d, seed) => luggage(tools, w, d, seed),
  stall: stall(),
  kiosk,
  flowerbed,
  lounger,
  pool,
  gravestone: graveOf,
  barricade,
  pram: pramOf,
  lamp: () => {},
  postbox({ m }) {
    m.with({ gloss: 0.7 }, () => {
      m.lathe(
        [0, 0, 0],
        [
          [0.32, 0],
          [0.3, 0.14],
          [0.27, 0.16],
          [0.27, 1.05],
          [0.34, 1.08],
          [0.33, 1.2],
          [0, 1.34],
        ],
        P.red,
        14,
      )
      m.box([0, 0.88, 0.25], [0.3, 0.05, 0.06], P.dark)
      m.box([0, 0.55, 0.255], [0.24, 0.2, 0.03], P.cream)
    })
    // Letters stick out of it: all say when they will be back.
    m.box([0.04, 0.9, 0.31], [0.2, 0.02, 0.16], P.white, { soft: 0 })
    m.lying([0.4, 0.015, 0.4], [0.24, 0.16], P.white, 0.3)
    m.lying([0.15, 0.015, 0.6], [0.24, 0.16], P.cream, 1.3)
  },
  statue({ m }, w) {
    m.with({ layer: "slabs" }, () => {
      m.box([0, 0, 0], [w, 0.7, w], 0x8f8a98, { soft: 0.05 })
      m.box([0, 0.7, 0], [w * 0.8, 0.12, w * 0.8], 0xa59fac)
      // Somebody with a small case, who points out of the town
      const s = 0x86a094
      m.lathe(
        [0, 0.8, 0],
        [
          [0.3, 0],
          [0.24, 0.3],
          [0.2, 0.7],
          [0.26, 1],
          [0.1, 1.12],
          [0, 1.14],
        ],
        s,
        10,
      )
      m.ball([0, 2.08, 0], [0.17, 0.2, 0.17], s)
      m.lathe(
        [0, 2.2, 0],
        [
          [0.28, 0],
          [0.16, 0.03],
          [0.15, 0.2],
          [0, 0.22],
        ],
        s,
        10,
      )
      m.rod(
        [
          [0.2, 1.7, 0],
          [0.5, 1.8, 0.1],
          [0.82, 1.94, 0.16],
        ],
        0.07,
        s,
        6,
      )
      m.box([-0.34, 1.05, 0.05], [0.12, 0.26, 0.36], s, { soft: 0.03 })
    })
  },
  woods({ m }, w, d, seed) {
    // Only what can be seen of them: their first trees
    const many = Math.floor((w * d) / 5)
    for (let i = 0; i < many; i += 1) {
      const [x, z] = [
        (mess(seed + i) - 0.5) * (w - 1.6),
        (mess(seed + i + 700) - 0.5) * (d - 1.2),
      ]
      const tall = 2.6 + mess(seed + i + 5) * 2.4
      const green = mixed(0x2f5a48, 0x1f3a44, mess(seed + i + 9))
      m.post([x, 0, z], 0.12, 0.7, P.bark, { sides: 5 })
      for (let by = 0; by < 3; by += 1)
        m.lathe(
          [x, 0.4 + (by * tall) / 3.4, z],
          [
            [1.02 - by * 0.26, 0],
            [0.12, tall / 2.2],
            [0, tall / 2.1],
          ],
          mixed(green, 0x4a7a5c, by * 0.18),
          7,
        )
    }
  },
  canal({ m }, w, d) {
    m.with({ layer: "slabs", gloss: 0.4 }, () =>
      m.box([0, 0, -d / 2 + 0.15], [w, 0.16, 0.3], 0x9a929c),
    )
    // Rings to tie boats to, one with a rope that has nothing at its end
    for (let x = -w / 2 + 6; x < w / 2; x += 9)
      m.post([x, 0.14, -d / 2 + 0.16], 0.09, 0.34, P.iron)
    m.rod(
      [
        [-3, 0.4, -d / 2 + 0.2],
        [-2.4, 0.08, -d / 2 + 0.8],
        [-1.6, 0.05, -d / 2 + 1.5],
      ],
      0.03,
      0xc9b489,
      5,
    )
    m.at({ x: 8, z: 0.4, turn: 0.1 }, () => {
      m.with({ layer: "planks" }, () => {
        m.ball([0, 0.1, 0], [1.7, 0.34, 0.62], 0x9a4a3a, 12, 6)
        m.lying([0, 0.36, 0], [2.2, 0.7], 0x6a4a34)
        m.box([0.2, 0.34, 0], [0.24, 0.06, 0.9], 0xc4955a)
      })
    })
  },
  rails({ m }, w) {
    m.with({ layer: "gravel" }, () =>
      m.box([0, 0, 0.2], [w, 0.1, 1.9], 0x7a6f68, { soft: 0.05 }),
    )
    for (let x = -w / 2; x < w / 2; x += 0.7)
      m.with({ layer: "planks" }, () =>
        m.box([x, 0.08, 0.2], [0.24, 0.06, 1.5], 0x5a4434, { soft: 0 }),
      )
    for (const z of [-0.3, 0.7])
      m.with({ gloss: 1 }, () =>
        m.box([0, 0.13, z], [w, 0.09, 0.07], 0x9aa2b4, { soft: 0 }),
      )
  },
  bus(tools, w, d) {
    const { m, shine, sign } = tools
    const body = 0xd8593c
    m.with({ gloss: 0.8 }, () => {
      m.box([0, 0.34, 0], [w, 0.85, d], body, { soft: 0.14 })
      m.box([0, 1.95, 0], [w, 0.34, d], P.cream, { soft: 0.14 })
      m.box([0, 0.3, 0], [w + 0.04, 0.12, d + 0.04], P.steel)
    })
    // Its windows are lit: the light was left on, and so was the wireless.
    m.with({ glow: 0.8 }, () => {
      m.box([0.55, 1.17, 0], [w - 1.5, 0.8, d - 0.1], 0xffd28a, { soft: 0 })
      m.box([w / 2 - 0.12, 1.17, 0], [0.16, 0.76, d - 0.4], 0xffd28a, {
        soft: 0,
      })
    })
    m.box([-w / 2 + 0.3, 1.17, -0.2], [0.5, 0.8, d - 0.5], 0x33384c)
    for (let x = -w / 2 + 1.5; x < w / 2; x += 1.05)
      m.box([x, 1.15, 0], [0.09, 0.84, d - 0.04], P.cream, { soft: 0 })
    // Its door stands open: a dark way in, with a step, and a case that got stuck
    m.with({ glow: 0.5 }, () =>
      m.box([-w / 2 + 1.05, 0.42, d / 2], [0.78, 1.46, 0.05], 0xe0a860, {
        soft: 0,
      }),
    )
    m.at({ x: -w / 2 + 0.62, z: d / 2 + 0.02, turn: -0.5 }, () =>
      m.box([0.2, 0.42, 0], [0.4, 1.46, 0.05], body, { soft: 0.02 }),
    )
    m.at({ x: -w / 2 + 1.46, z: d / 2 + 0.02, turn: 0.5 }, () =>
      m.box([-0.2, 0.42, 0], [0.4, 1.46, 0.05], body, { soft: 0.02 }),
    )
    m.box([-w / 2 + 1.05, 0.16, d / 2 + 0.16], [0.8, 0.1, 0.34], P.steel)
    suitcase(tools, [-w / 2 + 1.05, 0.44, d / 2 + 0.1], P.teal, { turn: 0.3 })
    for (const x of [-0.3, 0.32])
      for (const z of [-1, 1])
        m.at({ x: x * w, z: z * (d / 2 - 0.1), turn: z > 0 ? 0 : 2 }, () =>
          wheelAt(tools, [0, 0, 0], 0.38, 0.26),
        )
    m.with({ glow: 1.1 }, () => {
      for (const z of [-0.75, 0.75])
        m.ball([-w / 2 + 0.02, 0.62, z], [0.07, 0.15, 0.15], 0xfff0c0, 8, 5)
    })
    sign(
      {
        text: { en: "13  OUT OF HERE", es: "13  FUERA DE AQUÍ" },
        ink: "#ffd35c",
        board: "#20222e",
        font: "plain",
        glow: 0.9,
      },
      ...([
        [0.9, 2.12, d / 2 + 0.02],
        [3, 0.26],
      ] as const),
    )
    shine([-w / 2 + 1.05, 1.5, d / 2 + 0.6], 0xffc878, 1.3, 4.5)
    shine([0.6, 1.5, d / 2 + 0.2], 0xffc878, 0.8, 4)
  },
  musicStands(tools, w, _d, seed) {
    const { m, shine } = tools
    for (let i = 0; i < 4; i += 1) {
      const x = -w / 2 + 0.4 + i * ((w - 0.8) / 3)
      m.post([x, 0, 0.2], 0.02, 0.8, P.iron, { sides: 5 })
      m.patch(
        [
          [x - 0.2, 0.74, 0.3],
          [x + 0.2, 0.74, 0.3],
          [x + 0.2, 1, 0.14],
          [x - 0.2, 1, 0.14],
        ],
        P.white,
      )
      chair(
        tools,
        [x + 0.1, 0, -0.3],
        (mess(seed + i) - 0.5) * 0.5,
        0x7c5236,
        i === 2,
      )
    }
    // A tuba, on a chair of its own
    m.with({ gloss: 1 }, () => {
      m.lathe(
        [w / 2 - 0.3, 0.45, -0.3],
        [
          [0.1, 0],
          [0.18, 0.25],
          [0.12, 0.5],
          [0.2, 0.66],
          [0.36, 0.8],
          [0.3, 0.78],
        ],
        P.brass,
        12,
      )
    })
    shine([0, 2.4, 0.4], 0xffc47c, 1.6, 6, { isUnseen: true })
  },
  bandstandPost({ m }) {
    m.post([0, 0, 0], 0.07, 2.5, 0xf0e8d4)
    m.box([0, 0, 0], [0.3, 0.4, 0.3], 0xb5aeb4)
  },
  picnic(tools, w, d) {
    const { m } = tools
    for (let i = 0; i < 6; i += 1)
      for (let j = 0; j < 5; j += 1)
        m.lying(
          [-w / 2 + ((i + 0.5) * w) / 6, 0.02, -d / 2 + ((j + 0.5) * d) / 5],
          [w / 6, d / 5],
          (i + j) % 2 ? P.red : P.white,
        )
    m.with({ layer: "planks" }, () =>
      m.box([-0.4, 0.02, -0.2], [0.55, 0.3, 0.4], P.pale, { soft: 0.06 }),
    )
    m.rod(
      [
        [-0.6, 0.3, -0.2],
        [-0.4, 0.55, -0.2],
        [-0.2, 0.3, -0.2],
      ],
      0.025,
      P.oak,
      5,
    )
    bottle(tools, [0.3, 0.02, 0.2], 0x4f7a48)
    m.lathe(
      [0.4, 0.03, -0.3],
      [
        [0.1, 0],
        [0.16, 0.03],
        [0, 0.04],
      ],
      P.white,
      9,
    )
  },
  tomb({ m, shine }, w, d) {
    m.with({ layer: "slabs" }, () => {
      m.box([0, 0, 0], [w, 0.5, d], 0x8d8998, { soft: 0.04 })
      // Its lid is moved to the side, by somebody inside or outside.
      m.at({ x: 0.2, z: 0.16, turn: 0.08 }, () =>
        m.box([0, 0.5, 0], [w, 0.16, d], 0xa6a1ae, { soft: 0.05 }),
      )
    })
    m.with({ glow: 1.2 }, () =>
      m.box([-w / 2 + 0.16, 0.46, -d / 2 + 0.2], [0.24, 0.06, 0.3], 0xffb04c, {
        soft: 0,
      }),
    )
    shine([-w / 2, 0.6, 0], 0xffa040, 0.8, 3.5)
  },
  hole(tools, w, d) {
    const { m, shine } = tools
    // The one who lives there has light, a doormat and a bell.
    m.lying([0, 0.02, 0], [w - 0.1, d - 0.1], 0x1a1420)
    m.with({ glow: 1 }, () =>
      m.lying([0.1, 0.025, -0.3], [w * 0.5, d * 0.36], 0xffb860),
    )
    m.with({ layer: "gravel" }, () => {
      m.box([w / 2 - 0.02, 0, 0], [0.2, 0.18, d], 0x5f4b3a, { soft: 0.08 })
      m.box([-w / 2 - 0.2, 0, 0], [0.7, 0.4, d * 0.8], 0x5f4b3a, { soft: 0.18 })
    })
    m.rod(
      [
        [-w / 2 + 0.3, 0.02, -d / 2 + 0.2],
        [-w / 2 + 0.3, 0.6, -d / 2 - 0.1],
      ],
      0.03,
      P.oak,
      5,
    )
    m.rod(
      [
        [w / 2 - 0.3, 0.02, -d / 2 + 0.2],
        [w / 2 - 0.3, 0.6, -d / 2 - 0.1],
      ],
      0.03,
      P.oak,
      5,
    )
    m.box([0, 0, d / 2 + 0.3], [0.9, 0.04, 0.46], 0x9a6a34, { soft: 0.01 })
    m.post([w / 2 + 0.05, 0, d / 2 + 0.2], 0.03, 0.8, P.oak, { sides: 5 })
    m.with({ gloss: 1 }, () =>
      m.lathe(
        [w / 2 + 0.05, 0.78, d / 2 + 0.2],
        [
          [0.11, 0],
          [0.09, 0.08],
          [0, 0.13],
        ],
        P.brass,
        9,
      ),
    )
    tools.sign(
      { text: { en: "HOME", es: "HOGAR" }, ink: "#3a2414", font: "hand" },
      ...([[0, 0.05, d / 2 + 0.3], [0.7, 0.3], { faces: "up" }] as const),
    )
    shine([0, 0.3, -0.1], 0xffb050, 1.3, 4.5)
  },
  mausoleum(tools, w, d) {
    const { m, shine } = tools
    m.with({ layer: "slabs" }, () => {
      m.box([0, 0, 0], [w, 0.24, d], 0x9d97a6)
      m.box([0, 0.24, -0.2], [w - 0.5, 1.9, d - 0.8], 0xb3adb8, { soft: 0.02 })
      for (const x of [-1, -0.36, 0.36, 1])
        m.post([x * (w / 2 - 0.4), 0.24, d / 2 - 0.32], 0.12, 1.9, 0xc9c3cc)
      m.box([0, 2.1, 0], [w, 0.24, d], 0xa9a2b0)
      m.flap(
        [-w / 2, 2.34, d / 2],
        [w / 2, 2.34, d / 2],
        [0, 3, d / 2],
        0xb3adb8,
      )
      m.patch(
        [
          [-w / 2, 2.34, -d / 2],
          [-w / 2, 2.34, d / 2],
          [0, 3, d / 2],
          [0, 3, -d / 2],
        ],
        0x77738a,
      )
      m.patch(
        [
          [w / 2, 2.34, d / 2],
          [w / 2, 2.34, -d / 2],
          [0, 3, -d / 2],
          [0, 3, d / 2],
        ],
        0x77738a,
      )
    })
    m.with({ glow: 0.6 }, () =>
      m.box([0, 0.24, d / 2 - 0.62], [0.8, 1.5, 0.06], 0xe08a3c, { soft: 0 }),
    )
    for (const x of [-0.24, 0, 0.24])
      m.box([x, 0.24, d / 2 - 0.56], [0.04, 1.5, 0.04], P.iron, { soft: 0 })
    tools.sign(
      {
        text: { en: "FAMILY SUITE", es: "SUITE FAMILIAR" },
        ink: "#4a4458",
        font: "grand",
      },
      ...([
        [0, 2.23, d / 2 + 0.01],
        [2.4, 0.2],
      ] as const),
    )
    shine([0, 1, d / 2], 0xff9c48, 0.9, 4)
  },
  shed({ m }, w, d) {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [w, 1.7, d], 0x7d9a8c, { soft: 0.03 }),
    )
    m.with({ layer: "roof", gloss: 0.7 }, () =>
      m.patch(
        [
          [-w / 2 - 0.2, 1.65, d / 2 + 0.2],
          [w / 2 + 0.2, 1.65, d / 2 + 0.2],
          [w / 2 + 0.2, 2.3, -d / 2 - 0.1],
          [-w / 2 - 0.2, 2.3, -d / 2 - 0.1],
        ],
        0x94705f,
      ),
    )
    m.with({ layer: "planks" }, () => {
      const many = Math.floor(w / 1.2)
      for (let i = 0; i < many; i += 1)
        m.box(
          [((i + 0.5) / many - 0.5) * w, 0.05, d / 2],
          [0.72, 1.45, 0.06],
          i % 2 ? 0xe0d3b0 : 0xd88a5a,
          { soft: 0.02 },
        )
    })
  },
  post({ m }, w) {
    if (w > 0.5) {
      m.box([0, 0, 0], [w, 2.6, w], P.red, { soft: 0.05 })
      for (const y of [0.5, 1.2, 1.9])
        m.box([0, y, 0], [w + 0.02, 0.3, w + 0.02], P.cream, { soft: 0.02 })
      m.with({ glow: 2 }, () =>
        m.ball([0, 2.78, 0], [0.22, 0.22, 0.22], 0xffb648),
      )
    } else m.post([0, 0, 0], 0.06, 2.3, 0xd8d2c0)
  },
  barrow({ m }, w, d, seed) {
    const [long, turn] = w >= d ? [w, 0] : [d, 1]
    m.at({ turn }, () => {
      m.with({ gloss: 0.4 }, () =>
        m.box([0.05, 0.34, 0], [long * 0.62, 0.3, 0.52], P.green, {
          soft: 0.08,
          top: 0x5d4634,
        }),
      )
      wheelAt({ m } as Tools, [long * 0.36, 0, 0], 0.2, 0.08)
      for (const z of [-0.2, 0.2])
        m.rod(
          [
            [0.3, 0.36, z],
            [-0.3, 0.36, z],
            [-long / 2 - 0.1, 0.54, z],
          ],
          0.025,
          P.oak,
          5,
        )
      for (let i = 0; i < 4; i += 1)
        m.ball(
          [
            (mess(seed + i) - 0.5) * 0.5,
            0.66,
            (mess(seed + i + 5) - 0.5) * 0.3,
          ],
          [0.14, 0.09, 0.12],
          0x6a5038,
          6,
          4,
        )
    })
  },
  ladder({ m }, w, d) {
    const [high, lean] = [3.6, 0.5]
    m.at({ turn: d > w ? 1 : 0 }, () => {
      for (const x of [-0.22, 0.22])
        m.rod(
          [
            [x, 0, 0.1],
            [x, high, -lean],
          ],
          0.035,
          P.pale,
          5,
        )
      for (let i = 1; i < 10; i += 1)
        m.rod(
          [
            [-0.22, (i * high) / 10, 0.1 - (lean + 0.1) * (i / 10)],
            [0.22, (i * high) / 10, 0.1 - (lean + 0.1) * (i / 10)],
          ],
          0.022,
          P.pale,
          4,
        )
    })
  },
  tyres({ m }, w) {
    for (let i = 0; i < 3; i += 1)
      m.lathe(
        [i === 2 ? 0.1 : 0, i * 0.2, 0],
        [
          [w * 0.3, 0],
          [w * 0.42, 0.03],
          [w * 0.42, 0.17],
          [w * 0.3, 0.2],
          [w * 0.2, 0.17],
          [w * 0.2, 0.05],
        ],
        P.rubber,
        14,
      )
  },
}
export { table, bottle, wheelAt, car as carShape }
