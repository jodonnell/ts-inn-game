import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, pick, type Tools } from "./building"
import { hull, type Section } from "./hull"
import type { Mason, Vec } from "./mason"
import { tyre } from "./stationRoof"
import type { Make } from "./streetThings"

/*
 * What stands behind the station: two that won't drive again, with what was taken off them.
 * They are dull and brown, and on blocks, for nobody to take them for a car that is parked.
 */

const [RUST, DEEP, HOLE] = [0x7a4022, 0x3c2418, 0x0d0c12]
const [IRON, CONCRETE, MOSS] = [0x4a4a50, 0x77736c, 0x3c4630]

type Spot4 = readonly [Vec, Vec, Vec, Vec]

/** Rust that has eaten into the paint, with an uneven edge. */
const eaten = (m: Mason, at: Spot4, color: number, edge = 0.75) =>
  m.with({ layer: "worn", gloss: 0 }, () =>
    m.patch(at, color, undefined, undefined, [0.15, 0.15, edge, edge]),
  )

/** Two blocks and a board, instead of a wheel */
const blocks = (m: Mason, x: number, z: number, seed: number) =>
  m.at({ x, z, turn: (mess(seed) - 0.5) * 0.3 }, () => {
    m.box([0, 0, 0], [0.36, 0.17, 0.2], CONCRETE, { soft: 0.012 })
    for (const at of [-0.08, 0.08])
      m.box([at, 0.035, 0.1], [0.09, 0.1, 0.006], HOLE, { soft: 0 })
    m.with({ layer: "planks" }, () =>
      m.box([0.01, 0.17, 0], [0.42, 0.045, 0.17], 0x6a5038, { soft: 0.008 }),
    )
  })

/** An arch with nothing in it but the drum of a brake, on the side that `turn` looks to */
const emptyArch = (m: Mason, x: number, z: number, side: number, r = 0.3) =>
  m.at({ x, z, turn: side }, () => {
    const at = (i: number): Vec => {
      const way = (i / 10 - 0.5) * Math.PI
      return [Math.sin(way) * r, 0.2 + Math.cos(way) * r, 0.02]
    }
    for (let i = 0; i < 10; i += 1)
      m.patch([at(i), [0, 0.2, 0.02], at(i + 1), at(i)], HOLE)
    m.at({ y: 0.27, z: 0.03 }, () =>
      m.rod(
        [
          [0, 0, -0.04],
          [0, 0, 0.03],
        ],
        0.11,
        RUST,
        10,
      ),
    )
    m.ball([0, 0.27, 0.06], [0.05, 0.05, 0.03], IRON, 7, 4)
  })

/** Leaves, needles and moss, where nobody has wiped for years */
const grown = (
  m: Mason,
  y: number,
  [wide, long]: readonly [number, number],
  z: number,
  seed: number,
) => {
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (let i = 0; i < 4; i += 1) {
      const [x, at] = [
        (mess(seed + i) - 0.5) * wide * 0.7,
        z + (mess(seed + i + 9) - 0.5) * long * 0.7,
      ]
      const [a, b] = [wide * 0.28, long * 0.2]
      m.patch(
        [
          [x - a, y, at + b],
          [x + a, y, at + b],
          [x + a, y, at - b],
          [x - a, y, at - b],
        ],
        i % 2 ? MOSS : RUST,
        undefined,
        undefined,
        [0.7, 0.35, 0.8, 0.4],
      )
    }
  })
  for (let i = 0; i < 12; i += 1)
    m.lying(
      [
        (mess(seed + i + 20) - 0.5) * wide * 0.9,
        y + 0.004,
        z + (mess(seed + i + 40) - 0.5) * long * 0.9,
      ],
      [0.12, 0.018],
      i % 4 ? 0x6e5436 : 0xb0702c,
      mess(seed + i + 60) * 4,
    )
}

/** Weeds that have found a way up through it */
export const weeds = (m: Mason, [x, y, z]: Vec, high: number, seed: number) => {
  for (let i = 0; i < 9; i += 1) {
    const way = mess(seed + i) * Math.PI * 2
    const [dx, dz] = [Math.cos(way), Math.sin(way)]
    const out = 0.05 + mess(seed + i + 9) * 0.12
    m.flap(
      [x - dz * 0.02, y, z + dx * 0.02],
      [x + dz * 0.02, y, z - dx * 0.02],
      [x + dx * out, y + high * (0.6 + mess(seed + i + 4) * 0.4), z + dz * out],
      pick([0x4d6a34, 0x3e5a30, 0x6a7038], seed + i),
    )
  }
}

/** What is left of an engine */
const engine = (m: Mason, [x, y, z]: Vec) =>
  m.at({ x, y, z }, () => {
    m.box([0, 0, 0], [0.42, 0.17, 0.62], IRON, { soft: 0.03 })
    for (const side of [-1, 1]) {
      m.box([side * 0.17, 0.12, 0], [0.13, 0.1, 0.56], 0x5e3426, { soft: 0.03 })
      for (let i = 0; i < 4; i += 1)
        m.rod(
          [
            [side * 0.17, 0.22, -0.2 + i * 0.13],
            [side * 0.1, 0.27, -0.18 + i * 0.12],
            [0, 0.2, 0.1],
          ],
          0.009,
          0x16161c,
          3,
        )
    }
    m.post([0, 0.17, 0.02], 0.15, 0.07, 0x8a8c90, { sides: 12 })
    m.post([0, 0.24, 0.02], 0.03, 0.03, 0x24242a, { sides: 6 })
    m.with({ gloss: 0.6 }, () =>
      m.at({ z: 0.36, y: 0.08 }, () =>
        m.rod(
          [
            [0, 0, 0],
            [0, 0, 0.03],
          ],
          0.11,
          0x6a6e78,
          9,
        ),
      ),
    )
  })

/** An empty window, of which a few teeth of glass are left */
const broken = (m: Mason, [a, b, c, d]: Spot4, seed: number) => {
  m.patch([a, b, c, d], HOLE)
  const on = (u: number, v: number): Vec => {
    const by = (i: 0 | 1 | 2) =>
      (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v
    return [by(0), by(1) + 0.006, by(2)]
  }
  m.with({ gloss: 0.9 }, () => {
    for (let i = 0; i < 6; i += 1) {
      if (mess(seed + i * 5) < 0.3) continue
      const from = i / 6
      const v = i % 2 ? 1 : 0
      const tip = v ? 0.72 + mess(seed + i) * 0.24 : 0.04 + mess(seed + i) * 0.2
      const tooth = [on(from, v), on(from + 0.16, v), on(from + 0.07, tip)]
      m.patch(
        v
          ? [tooth[1], tooth[0], tooth[2], tooth[1]]
          : [tooth[0], tooth[1], tooth[2], tooth[0]],
        0x343c44,
      )
    }
  })
}

const lengthwise =
  (make: (tools: Tools, wide: number, long: number, seed: number) => void) =>
  (tools: Tools, w: number, d: number, seed: number) =>
    tools.m.at({ turn: w > d ? 1 : 0 }, () =>
      make(tools, Math.min(w, d), Math.max(w, d), seed),
    )

/** A low long one like those at the pumps, once: its hood is off, and its doors don't match. */
export const wreckedCar: Make = lengthwise(({ m }, wide, long, seed) => {
  const [half, end] = [wide / 2, long / 2]
  const [paint, other] = [0x7e6a50, 0x59654e]
  const skin = (at: number) =>
    mixed(paint, RUST, 0.35 + 0.45 * mess(seed + at * 3))
  const shell = (x: number, foot: number, all: readonly Section[], own = 0) =>
    m.at({ x: x * half }, () =>
      hull(
        m,
        all.map(([z, by, high]): Section => [z * end, by * half, high]),
        foot,
        (_, along) => skin(along + own),
      ),
    )
  m.with({ gloss: 0.18 }, () => {
    // Lower at the corner where a block has sunk in
    shell(0, 0.2, [
      [-0.96, 0.8, 0.5],
      [-0.92, 0.92, 0.6],
      [-0.6, 0.97, 0.63],
      [0.25, 0.97, 0.62],
      [0.33, 0.96, 0.45],
      [0.9, 0.9, 0.42],
      [0.95, 0.82, 0.38],
    ])
    shell(
      0,
      0.4,
      [
        [-0.94, 0.46, 0.56],
        [-0.9, 0.52, 0.68],
        [-0.72, 0.54, 0.72],
        [-0.56, 0.54, 0.71],
      ],
      9,
    )
    for (const side of [-1, 1]) {
      shell(
        side * 0.78,
        0.3,
        [
          [0.2, 0.13, 0.6],
          [0.34, 0.17, 0.68],
          [0.7, 0.18, 0.7],
          [0.9, 0.17, 0.67],
          [0.95, 0.15, 0.58],
        ],
        side * 4,
      )
      shell(
        side * 0.8,
        0.34,
        [
          [-0.96, 0.1, 0.82],
          [-0.93, 0.12, 0.85],
          [-0.72, 0.15, 0.76],
          [-0.4, 0.16, 0.69],
          [-0.22, 0.12, 0.62],
        ],
        side * 7,
      )
    }
  })
  // Where its hood was
  m.box([0, 0.36, end * 0.61], [wide * 0.6, 0.11, end * 0.6], HOLE, { soft: 0 })
  engine(m, [0, 0.42, end * 0.6])
  weeds(m, [half * 0.42, 0.46, end * 0.78], 0.42, seed)
  // The cabin: posts, a roof, and holes
  const [low, high] = [0.63, 1.03]
  const [front, rear, topFront, topRear] = [0.3, -0.62, 0.06, -0.42].map(
    (by) => by * end,
  )
  const [foot, head] = [half * 0.8, half * 0.68]
  broken(
    m,
    [
      [-foot, low, front],
      [foot, low, front],
      [head, high, topFront],
      [-head, high, topFront],
    ],
    seed,
  )
  broken(
    m,
    [
      [foot, low, rear],
      [-foot, low, rear],
      [-head, high, topRear],
      [head, high, topRear],
    ],
    seed + 3,
  )
  for (const side of [-1, 1]) {
    const [x, y] = [side * foot, side * head]
    const [a, b, c, d]: Spot4 = [
      [x, low, front],
      [x, low, rear],
      [y, high, topRear],
      [y, high, topFront],
    ]
    broken(m, side > 0 ? [a, b, c, d] : [b, a, d, c], seed + 5 + side)
    for (const [from, to] of [
      [front, topFront],
      [rear, topRear],
      [-end * 0.16, -end * 0.16],
    ])
      m.rod(
        [
          [x, low, from],
          [y, high, to],
        ],
        ...([0.034, RUST, 5] as const),
      )
    // Another car's door, and the drip of rust beneath its handle
    m.with({ gloss: 0.2 }, () =>
      m.box(
        [side * half * 0.965, 0.28, end * 0.05],
        [0.04, 0.33, end * 0.4],
        side > 0 ? other : mixed(paint, 0xb0a890, 0.3),
        { soft: 0.015 },
      ),
    )
    const out = side * half * 0.992
    for (const [from, to, tall] of [
      [-0.9, -0.5, 0.36],
      [-0.16, 0.24, 0.2],
      [0.42, 0.9, 0.3],
    ]) {
      const line: Spot4 = [
        [out, 0.2, to * end],
        [out, 0.2, from * end],
        [out, 0.2 + tall, from * end],
        [out, 0.2 + tall, to * end],
      ]
      const [p, q, r, s] = line
      eaten(m, side > 0 ? line : [q, p, s, r], DEEP)
    }
    for (const z of [-end * 0.6, end * 0.62]) {
      emptyArch(m, side * half * 0.98, z, side)
      blocks(m, side * half * 0.7, z * 0.86, seed + z + side)
    }
  }
  m.with({ gloss: 0.2 }, () =>
    hull(
      m,
      [
        [topRear - 0.05, head * 0.96, high + 0.01],
        [topRear + 0.03, head * 1.04, high + 0.05],
        [(topRear + topFront) / 2, head * 1.06, high + 0.05],
        [topFront - 0.04, head * 1.04, high + 0.05],
        [topFront + 0.05, head * 0.96, high + 0.01],
      ],
      ...([high - 0.03, (_: number, at: number) => skin(at + 20)] as const),
    ),
  )
  grown(m, high + 0.056, [head * 1.9, topFront - topRear], -end * 0.18, seed)
  grown(m, 0.73, [half, end * 0.3], -end * 0.74, seed + 7)
  // Its mouth without a bar, holes for its lamps, and a bumper by one end
  m.box([0, 0.27, end * 0.93], [wide * 0.62, 0.15, 0.05], HOLE, { soft: 0 })
  for (const side of [-1, 1])
    m.at({ x: side * half * 0.78, y: 0.54, z: end * 0.94 }, () => {
      m.rod(
        [
          [0, 0, 0],
          [0, 0, 0.02],
        ],
        0.1,
        0x5a5e66,
        10,
      )
      m.ball([0, 0, 0.018], [0.075, 0.075, 0.01], HOLE, 9, 4)
    })
  m.with({ gloss: 0.5 }, () =>
    m.rod(
      [
        [-half * 0.9, 0.32, end * 0.97],
        [half * 0.2, 0.2, end * 0.99],
        [half * 0.85, 0.05, end * 0.97],
      ],
      ...([0.045, 0x74706c, 6] as const),
    ),
  )
})

/** Somebody's house on wheels, without the wheels. It has burnt at its front. */
export const wreckedVan: Make = lengthwise(({ m }, wide, long, seed) => {
  const [half, end] = [wide / 2, long / 2]
  const [paint, pale] = [0x6c5238, 0x968874]
  const [waist, roof] = [0.88, 1.66]
  const burnt = (color: number, along: number, all: number) => {
    const by = along / all
    return mixed(
      mixed(color, RUST, 0.25 + 0.35 * mess(seed + along)),
      0x1c1614,
      Math.max(0, by - 0.45) * 1.5,
    )
  }
  const rows = [-0.95, -0.9, -0.5, -0.1, 0.3, 0.6, 0.8, 0.92, 0.95]
  m.with({ gloss: 0.15 }, () => {
    hull(
      m,
      rows.map((z, i): Section => [
        z * end,
        half * (i === 0 ? 0.9 : i > 6 ? 0.9 : 0.97),
        waist,
      ]),
      0.22,
      (_, at) => burnt(paint, at, rows.length),
    )
    const above = [-0.93, -0.87, -0.4, 0, 0.35, 0.55]
    hull(
      m,
      above.map((z, i): Section => [
        z * end,
        half * (i === 0 ? 0.84 : 0.91),
        roof - (i === 0 ? 0.1 : i === 3 ? 0.05 : 0),
      ]),
      ...([
        waist,
        (_: number, at: number) => burnt(pale, at + 1, above.length + 2),
      ] as const),
    )
  })
  // Its windscreen is gone, with what held it.
  broken(
    m,
    [
      [-half * 0.82, waist, end * 0.88],
      [half * 0.82, waist, end * 0.88],
      [half * 0.8, roof - 0.12, end * 0.56],
      [-half * 0.8, roof - 0.12, end * 0.56],
    ],
    seed,
  )
  for (const side of [-1, 1]) {
    m.rod(
      [
        [side * half * 0.84, waist, end * 0.88],
        [side * half * 0.82, roof - 0.08, end * 0.56],
      ],
      ...([0.04, DEEP, 5] as const),
    )
    const x = side * half * 0.925
    for (const [from, to] of [
      [-0.8, -0.45],
      [-0.36, -0.02],
      [0.1, 0.46],
    ]) {
      const [a, b]: readonly [number, number] =
        side > 0 ? [to * end, from * end] : [from * end, to * end]
      broken(
        m,
        [
          [x, waist + 0.14, a],
          [x, waist + 0.14, b],
          [x, roof - 0.2, b],
          [x, roof - 0.2, a],
        ],
        seed + from * 9 + side,
      )
    }
    // Boards over one of them, from when somebody slept there
    for (const [y, lean] of [
      [1.08, 0.03],
      [1.28, -0.04],
    ])
      m.with({ layer: "planks" }, () =>
        m.rod(
          [
            [x + side * 0.03, y, -end * 0.84],
            [x + side * 0.03, y + lean, -end * 0.42],
          ],
          ...([0.055, 0x6e5a44, 4] as const),
        ),
      )
    // A door slides no more: a dark way in.
    const out = side * half * 0.985
    const way: Spot4 = [
      [out, 0.3, end * 0.42],
      [out, 0.3, end * 0.04],
      [out, waist + 0.02, end * 0.04],
      [out, waist + 0.02, end * 0.42],
    ]
    m.patch(side > 0 ? way : [way[1], way[0], way[3], way[2]], HOLE)
    for (const [from, to, tall] of [
      [-0.93, -0.55, 0.42],
      [-0.4, 0, 0.26],
      [0.48, 0.9, 0.5],
    ]) {
      const [a, b]: readonly [number, number] =
        side > 0 ? [to * end, from * end] : [from * end, to * end]
      eaten(
        m,
        [
          [out, 0.22, a],
          [out, 0.22, b],
          [out, 0.22 + tall, b],
          [out, 0.22 + tall, a],
        ],
        DEEP,
      )
    }
    for (const z of [-end * 0.62, end * 0.68]) {
      emptyArch(m, side * half * 0.975, z, side, 0.34)
      blocks(m, side * half * 0.68, z * 0.9, seed + z + side)
    }
  }
  // A roof rack with one bar left, and two tyres for it not to rattle
  m.rod(
    [
      [-half * 0.8, roof + 0.05, -end * 0.2],
      [half * 0.8, roof + 0.05, -end * 0.24],
    ],
    ...([0.022, RUST, 5] as const),
  )
  tyre(m, [-half * 0.2, roof - 0.01, -end * 0.58], 0.3, seed)
  tyre(m, [half * 0.3, roof - 0.02, 0.1], 0.27, seed + 1)
  grown(m, roof + 0.012, [wide * 0.75, long * 0.6], -end * 0.2, seed)
  // Its nose, black, with two holes to look with
  for (const side of [-1, 1])
    m.at({ x: side * half * 0.6, y: 0.62, z: end * 0.952 }, () => {
      m.ball([0, 0, 0], [0.13, 0.13, 0.02], 0x5c5048, 11, 4)
      m.ball([0, 0, 0.012], [0.095, 0.095, 0.015], HOLE, 10, 4)
    })
  m.with({ gloss: 0.4 }, () =>
    m.rod(
      [
        [-half * 0.9, 0.3, end * 0.96],
        [half * 0.9, 0.34, end * 0.96],
      ],
      ...([0.05, 0x5e5650, 6] as const),
    ),
  )
  weeds(m, [half * 0.4, 0, end * 0.99], 0.4, seed + 2)
})

/** Five on each other, one that leans on them, and rain in the uppermost */
export const scrapTyres: Make = ({ m }, w, _d, seed) => {
  const r = w * 0.36
  for (let i = 0; i < 4; i += 1)
    tyre(
      m,
      [
        -w * 0.1 + (mess(seed + i) - 0.5) * 0.1,
        i * 0.172,
        -w * 0.1 + (mess(seed + i + 5) - 0.5) * 0.1,
      ],
      r,
      seed + i,
    )
  tyre(m, [w * 0.2, 0, w * 0.22], r * 0.78, seed + 8)
  weeds(m, [-w * 0.36, 0, w * 0.34], 0.34, seed)
  weeds(m, [w * 0.42, 0, -w * 0.28], 0.26, seed + 3)
}

/** With what is still in them: bottles that go back, and parts that fit nothing */
export const scrapCrates: Make = ({ m }, w, d, seed) => {
  const slatted = (
    [x, y, z]: Vec,
    [wide, high, deep]: Vec,
    turn: number,
    fill: () => void,
  ) =>
    m.at({ x, y, z, turn }, () => {
      m.with({ layer: "planks" }, () => {
        m.box([0, 0, 0], [wide - 0.05, high * 0.5, deep - 0.05], 0x2a1d14, {
          soft: 0,
        })
        const each = high / 3
        for (let row = 0; row < 3; row += 1) {
          const color = mixed(0x8e6c44, 0x5c4a38, mess(seed + row + x * 7))
          for (const side of [-1, 1]) {
            m.box(
              [0, row * each, (side * (deep - 0.03)) / 2],
              [wide, each * 0.8, 0.03],
              ...([color, { soft: 0.006 }] as const),
            )
            m.box(
              [(side * (wide - 0.03)) / 2, row * each, 0],
              [0.03, each * 0.8, deep],
              ...([mixed(color, 0x2a2018, 0.15), { soft: 0.006 }] as const),
            )
          }
        }
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          m.box(
            [a * (wide / 2 - 0.035), 0, b * (deep / 2 - 0.035)],
            [0.06, high * 0.98, 0.06],
            ...([0x6a5036, { soft: 0.006 }] as const),
          )
      })
      fill()
    })
  const size = Math.min(w, d) * 0.52
  slatted([-w * 0.2, 0, -d * 0.18], [size, 0.46, size], 0.06, () => {
    for (let i = 0; i < 9; i += 1)
      m.with({ gloss: 0.9 }, () =>
        m.lathe(
          [
            (((i % 3) - 1) * size) / 3.6,
            0.2,
            ((Math.floor(i / 3) - 1) * size) / 3.6,
          ],
          [
            [0.05, 0],
            [0.05, 0.16],
            [0.02, 0.23],
            [0.02, 0.29],
            [0, 0.29],
          ],
          pick([0x3c6a48, 0x6e4422, 0x8aa0a0], seed + i),
          7,
        ),
      )
  })
  slatted([w * 0.24, 0, -d * 0.2], [size * 0.8, 0.4, size], -0.05, () => {
    m.at({ y: 0.26, turn: 0.4 }, () => engine(m, [0, -0.02, 0]))
  })
  slatted([w * 0.02, 0, d * 0.26], [size * 1.1, 0.3, size * 0.75], 0.12, () => {
    for (let i = 0; i < 5; i += 1)
      m.with({ gloss: 0.5 }, () =>
        m.rod(
          [
            [-0.24 + i * 0.1, 0.18 + i * 0.01, -0.18],
            [-0.18 + i * 0.1, 0.36, 0.16],
          ],
          ...([
            0.028,
            pick([PAINT.steel, RUST, 0x54463c], seed + i),
            6,
          ] as const),
        ),
      )
  })
}

/** What is there, by what it is on the map */
export const IN_YARD = {
  ...{ car: wreckedCar, van: wreckedVan },
  ...{ tyres: scrapTyres, crates: scrapCrates },
} as const
