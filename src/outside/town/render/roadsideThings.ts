import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { AMBER, COLD, mess, PAINT, pick, type Tools } from "./building"
import type { Vec } from "./mason"
import { car } from "./cars"
import { wheelAt } from "./luggage"
import type { Make } from "./streetThings"

/*
 * What stands in the town along the highway, as in streetThings.ts: each round the middle of
 * what it covers, `w` wide and `d` deep, with its front to the south.
 */

const P = PAINT
const CHROME = 0xc4ccd8
const VINYL = 0xb23a4c
export const NEON = { pink: 0xff6fa8, blue: 0x6fc8ff } as const
/** The light under the canopy and in the shop, which is good for nobody's looks. */
export const FROST = 0xe0f0ff

const both = (en: string, es: string) => ({ en, es })

/** Made for something as wide as it is long, whichever way it lies. */
const along =
  (make: Make): Make =>
  (tools, w, d, seed) =>
    w >= d
      ? make(tools, w, d, seed)
      : tools.m.at({ turn: 1 }, () => make(tools, d, w, seed))

const counterTop = ({ m }: Tools, w: number, d: number, high: number) => {
  m.with({ gloss: 1 }, () => {
    m.box([0, high, 0], [w, 0.07, d], 0xe9e4dc, { soft: 0.02 })
    m.box([0, high - 0.04, 0], [w + 0.04, 0.05, d + 0.04], CHROME, {
      soft: 0.01,
    })
  })
}

const plate = ({ m }: Tools, [x, y, z]: Vec, food?: number) => {
  m.with({ gloss: 0.8 }, () =>
    m.lathe(
      [x, y, z],
      [
        [0.15, 0.02],
        [0.1, 0.012],
        [0, 0.012],
      ],
      P.white,
      9,
    ),
  )
  if (food !== undefined)
    m.ball([x, y + 0.03, z], [0.08, 0.05, 0.08], food, 6, 4)
}
const cup = ({ m }: Tools, [x, y, z]: Vec) =>
  m.with({ gloss: 0.7 }, () => m.post([x, y, z], 0.045, 0.09, P.white))
/** What was red once, and what was yellow. */
const sauces = ({ m }: Tools, [x, y, z]: Vec) => {
  for (const [by, color] of [
    [-0.05, P.red],
    [0.05, P.yellow],
  ] as const)
    m.post([x + by, y, z], 0.03, 0.15, color, { top: 0.012, sides: 6 })
}

/** With ribs of chrome along it */
const counterFront = (tools: Tools, w: number, d: number) => {
  const { m } = tools
  m.box([0, 0, 0], [w, 0.86, d - 0.3], VINYL, { soft: 0.02 })
  m.with({ gloss: 1 }, () => {
    for (const y of [0.18, 0.4, 0.62])
      m.box([0, y, 0], [w + 0.01, 0.07, d - 0.26], CHROME, { soft: 0.01 })
  })
  counterTop(tools, w, d, 0.86)
}

const lunchCounter: Make = (tools, w, d, seed) => {
  counterFront(tools, w, d)
  for (let x = -w / 2 + 0.8, i = 0; x < w / 2 - 0.3; x += 1.35, i += 1) {
    const own = seed + i * 7
    if (mess(own) > 0.3)
      plate(
        tools,
        [x, 0.93, 0.22],
        mess(own + 1) > 0.4
          ? pick([0xb5803c, 0x6a4a2c, 0x7c8a3c], own)
          : undefined,
      )
    if (mess(own + 2) > 0.4) cup(tools, [x + 0.34, 0.93, 0.1])
    if (i % 2 === 0) sauces(tools, [x + 0.62, 0.93, -0.1])
  }
}

/** Under glass: what is left of the pies. */
const pies: Make = (tools, w, d) => {
  const { m, shine } = tools
  counterFront(tools, w, d)
  for (const [x, color] of [
    [-0.3, 0xc98a3c],
    [0.3, 0x9a3a4c],
  ] as const) {
    m.with({ gloss: 1 }, () => m.post([x, 0.93, 0], 0.07, 0.12, CHROME))
    m.lathe(
      [x, 1.05, 0],
      [
        [0.24, 0],
        [0.25, 0.07],
        [0.16, 0.1],
        [0, 0.1],
      ],
      color,
      10,
    )
  }
  m.with({ glow: 1.2 }, () =>
    m.box([0, 1.36, -d * 0.36], [w * 0.8, 0.05, 0.05], 0xfff0d0, { soft: 0 }),
  )
  shine([0, 1.3, 0.2], 0xffe2b0, 0.8, 3)
}

/** Where plates come through from the kitchen: orders hang over it that nobody took. */
const hatch: Make = (tools, w, d, seed) => {
  const { m } = tools
  m.box([0, 0, 0], [w, 0.96, d * 0.6], 0xf0e6d4, { soft: 0.01 })
  m.with({ gloss: 1 }, () =>
    m.box([0, 0.96, 0], [w, 0.06, d], CHROME, { soft: 0.02 }),
  )
  for (let i = 0; i < 4; i += 1)
    if (mess(seed + i) > 0.3)
      plate(
        tools,
        [-w / 2 + 0.6 + i * 0.85, 1.02, 0],
        pick([0xb5803c, 0x9a4a2c], seed + i),
      )
}

const boothTable: Make = (tools, w, d, seed) => {
  const { m } = tools
  // The benches at both its sides, in the red of all diners
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + 0.42)
    m.with({ gloss: 0.7 }, () => {
      m.box([x, 0.12, 0], [0.74, 0.3, d], VINYL, { soft: 0.07 })
      m.box([x, 0, 0], [0.66, 0.12, d - 0.1], P.dark, { soft: 0 })
    })
  }
  m.with({ gloss: 1 }, () => {
    m.post([0, 0, 0], 0.09, 0.66, CHROME)
    m.box([0, 0.66, 0], [w * 0.86, 0.06, d], 0xf0ebe2, { soft: 0.03 })
    m.box([0, 0.65, 0], [w * 0.86 + 0.03, 0.04, d + 0.03], CHROME, {
      soft: 0.01,
    })
  })
  sauces(tools, [0, 0.72, d * 0.38])
  m.with({ gloss: 0.8 }, () =>
    m.box([0.02, 0.72, d * 0.26], [0.14, 0.12, 0.05], CHROME, { soft: 0.01 }),
  )
  for (const side of [-1, 1]) {
    if (mess(seed + side) > 0.35)
      plate(
        tools,
        [side * 0.26, 0.72, -0.2],
        pick([0xb5803c, 0x6a4a2c], seed + side),
      )
    if (mess(seed + side + 5) > 0.4) cup(tools, [side * 0.3, 0.72, 0.12])
  }
}

const boothBack: Make = ({ m }, w, d) => {
  m.with({ gloss: 0.7 }, () => {
    m.box([0, 0, 0], [w, 1.14, d], VINYL, { soft: 0.05 })
    for (let z = -d / 2 + 0.3; z < d / 2; z += 0.4)
      m.box([0, 0.5, z], [w + 0.03, 0.56, 0.03], mixed(VINYL, 0, 0.35), {
        soft: 0,
      })
  })
  m.with({ gloss: 1 }, () =>
    m.box([0, 1.12, 0], [w + 0.05, 0.06, d + 0.02], CHROME, { soft: 0.02 }),
  )
}

/** It still has its lights on, and one coin's worth of a song in it. */
const jukebox: Make = (tools, w, d) => {
  const { m, shine } = tools
  m.with({ layer: "planks", gloss: 0.6 }, () =>
    m.box([0, 0, 0], [w * 0.9, 1.05, d * 0.7], 0x7a3c2a, { soft: 0.06 }),
  )
  m.with({ glow: 1.9, channel: "neon" }, () => {
    for (const [r, color] of [
      [0.5, 0xff9a3c],
      [0.4, NEON.pink],
    ] as const)
      m.rod(
        [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((by): Vec => {
          const angle = (by * Math.PI) / 2
          return [Math.sin(angle) * r, 0.98 + Math.cos(angle) * r, d * 0.36]
        }),
        0.035,
        color,
        5,
      )
    m.box([0, 0.3, d * 0.36], [w * 0.5, 0.34, 0.03], 0xffc46a, { soft: 0.01 })
  })
  m.with({ gloss: 1 }, () =>
    m.box([0, 0.78, d * 0.36], [w * 0.7, 0.12, 0.05], CHROME, { soft: 0.02 }),
  )
  shine([0, 1.1, d * 0.6], 0xff8a6a, 1.1, 3.6, { channel: "neon" })
}

const grill: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  m.with({ gloss: 1 }, () => {
    m.box([0, 0, 0], [w, 0.84, d], P.steel, { soft: 0.03 })
    m.box([0, 1.7, -d * 0.1], [w, 0.34, d * 0.8], CHROME, { soft: 0.05 })
    for (let i = 0; i < 5; i += 1)
      m.post([-w / 2 + 0.3 + i * 0.5, 0.7, d / 2], 0.04, 0.05, P.dark)
  })
  m.box([0, 0.84, 0], [w * 0.92, 0.04, d * 0.8], 0x2c2a30, { soft: 0.01 })
  for (let i = 0; i < 6; i += 1)
    if (mess(seed + i) > 0.35)
      m.lathe(
        [-w * 0.36 + i * 0.42, 0.88, (mess(seed + i * 3) - 0.5) * 0.4],
        [
          [0.1, 0],
          [0.1, 0.03],
          [0, 0.035],
        ],
        0x2a1a14,
        7,
      )
  // One flame was never turned off.
  m.with({ glow: 1.6, channel: "dying" }, () =>
    m.box([w * 0.3, 0.5, d / 2], [0.5, 0.05, 0.03], 0x6fa8ff, { soft: 0 }),
  )
  shine([w * 0.3, 0.8, d / 2 + 0.3], 0xff9a5a, 0.8, 3, { channel: "dying" })
}

const prep: Make = (tools, w, d, seed) => {
  const { m } = tools
  m.with({ gloss: 1 }, () => {
    m.box([0, 0.76, 0], [w, 0.07, d], CHROME, { soft: 0.02 })
    m.box([0, 0.2, 0], [w - 0.2, 0.04, d - 0.2], P.steel, { soft: 0 })
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        m.post([x * (w / 2 - 0.1), 0, z * (d / 2 - 0.1)], 0.035, 0.78, P.steel)
  })
  m.box([-w * 0.28, 0.83, 0], [0.7, 0.04, 0.45], P.pale, { soft: 0.01 })
  m.with({ gloss: 1 }, () => {
    m.box([-w * 0.24, 0.87, 0.05], [0.34, 0.015, 0.06], 0xdfe6ee, { soft: 0 })
    m.post([w * 0.1, 0.24, 0.1], 0.2, 0.26, P.steel)
    m.post([w * 0.32, 0.83, -0.1], 0.17, 0.22, P.steel)
  })
  for (let i = 0; i < 5; i += 1)
    m.ball(
      [
        w * 0.02 + mess(seed + i) * 0.6,
        0.87,
        (mess(seed + i + 9) - 0.5) * d * 0.6,
      ],
      ...([
        [0.06, 0.05, 0.06],
        pick([0xb0452f, 0xd8b070, 0x7c8a3c], seed + i),
        6,
        4,
      ] as const),
    )
}

const shopCounter: Make = (tools, w, d, seed) => {
  const { m } = tools
  m.box([0, 0, 0], [w, 0.86, d - 0.1], 0xd8dde2, { soft: 0.02 })
  m.box([0, 0.5, 0], [w + 0.01, 0.14, d - 0.08], 0x2f6fae, { soft: 0 })
  counterTop(tools, w, d, 0.86)
  for (let i = 0; i < 6; i += 1)
    m.box(
      [-w / 2 + 0.3 + i * 0.36, 0.93, d * 0.18],
      [0.24, 0.1 + mess(seed + i) * 0.06, 0.16],
      ...([
        pick([P.red, P.yellow, P.teal, P.pink], seed + i),
        { soft: 0.01 },
      ] as const),
    )
}

const iceBox: Make = (tools, w, d) => {
  const { m, sign, shine } = tools
  m.with({ gloss: 0.8 }, () => {
    m.box([0, 0, 0], [w, 1.3, d], 0xdfe8ee, { soft: 0.05 })
    m.box([0, 0.1, d / 2], [0.03, 1, 0.03], P.steel, { soft: 0 })
  })
  sign(
    {
      ...{ text: both("ICE", "HIELO"), ink: "#e8f6ff", board: "#2f6fae" },
      ...{ font: "wide", glow: 0.7, channel: "dying" },
    },
    ...([
      [0, 0.86, d / 2 + 0.03],
      [w * 0.8, 0.5],
    ] as const),
  )
  shine([0, 1, d / 2 + 0.4], FROST, 0.6, 2.4, { channel: "dying" })
}

const barrier: Make = along((tools, w, d) => {
  const { m, shine } = tools
  const many = Math.max(3, Math.round(w / 0.45))
  m.with({ layer: "slabs" }, () => {
    m.box([0, 0, 0], [w, 0.26, d], 0xa8a4a6, { soft: 0.05 })
    m.box([0, 0.26, 0], [w, 0.56, d * 0.5], 0xb8b4b4, { soft: 0.06 })
  })
  for (let i = 0; i < many; i += 1)
    m.box(
      [-w / 2 + ((i + 0.5) * w) / many, 0.42, 0],
      [w / many - 0.02, 0.24, d * 0.5 + 0.03],
      ...([i % 2 ? P.white : 0xd8622c, { soft: 0 }] as const),
    )
  m.with({ glow: 2.4, channel: "dying" }, () =>
    m.ball([w * 0.4, 0.92, 0], [0.09, 0.11, 0.09], 0xffa030, 7, 5),
  )
  shine([w * 0.4, 1, 0.3], 0xff9a30, 0.9, 3.4, { channel: "dying" })
})

const dumpster: Make = along(({ m }, w, d, seed) => {
  const color = pick([0x3c6a50, 0x3f5f7c, 0x6a4a3a], seed)
  m.with({ gloss: 0.4 }, () => {
    m.box([0, 0.12, 0], [w, 1.02, d], color, { soft: 0.04 })
    for (let x = -w / 2 + 0.3; x < w / 2; x += 0.5)
      m.box([x, 0.14, 0], [0.07, 0.9, d + 0.06], mixed(color, 0, 0.25), {
        soft: 0,
      })
    m.box([-w * 0.25, 1.14, 0], [w * 0.48, 0.05, d + 0.04], P.dark, {
      soft: 0.02,
    })
  })
  // The other lid is open, and it is full.
  for (let i = 0; i < 4; i += 1)
    m.ball(
      [w * (0.08 + i * 0.11), 1.16, (mess(seed + i) - 0.5) * d * 0.4],
      [0.26, 0.2, 0.28],
      ...([pick([0x24242c, 0x2c2a34, 0xc9c2b0], seed + i), 7, 5] as const),
    )
  m.ball([-w / 2 - 0.1, 0.18, d * 0.45], [0.26, 0.2, 0.24], 0x24242c, 7, 5)
})

const fuelPump: Make = (tools, w, d) => {
  const { m, shine } = tools
  m.with({ gloss: 0.8 }, () => {
    m.box([0, 0.08, 0], [w * 0.84, 1.42, d * 0.62], 0xe8ecf0, { soft: 0.05 })
    m.box([0, 0.1, 0], [w * 0.86, 0.44, d * 0.64], 0x2f6fae, { soft: 0.04 })
    m.box([0, 1.5, 0], [w * 0.9, 0.2, d * 0.66], 0xd23c34, { soft: 0.04 })
  })
  for (const side of [-1, 1]) {
    m.with({ glow: 1.1 }, () =>
      m.box([0, 1.08, side * d * 0.31], [w * 0.56, 0.24, 0.03], 0xbfe8c0, {
        soft: 0,
      }),
    )
    m.rod(
      [
        [w * 0.42, 1.2, side * 0.1],
        [w * 0.6, 0.6, side * 0.22],
        [w * 0.5, 0.22, side * 0.3],
        [w * 0.42, 0.8, side * 0.3],
      ],
      0.035,
      P.rubber,
      5,
    )
  }
  shine([0, 1.1, d * 0.6], 0xcfeee0, 0.5, 2.2)
}

const canopyPost: Make = ({ m }, w) =>
  m.with({ gloss: 0.7 }, () => {
    m.box([0, 0, 0], [w * 0.8, 3.6, w * 0.8], 0xe8ecf0, { soft: 0.03 })
    m.box([0, 0, 0], [w, 0.7, w], 0xe0b43c, { soft: 0.03 })
  })

/** The tall one at the road, which is seen from the inn */
const dinerSign: Make = (tools) => {
  const { m, sign, shine } = tools
  m.with({ gloss: 0.8 }, () => {
    for (const x of [-0.36, 0.36])
      m.post([x, 0, 0], 0.09, 3.1, CHROME, { sides: 7 })
    m.box([0, 2.2, 0], [3.4, 1.5, 0.3], 0x3a2c4c, { soft: 0.12 })
  })
  sign(
    {
      ...{ text: both("Dot's Diner", "Diner Dot"), ink: "#ff7fb4" },
      ...{ font: "neon", glow: 2.6, channel: "neon" },
    },
    ...([
      [0, 3.08, 0.17],
      [3, 0.72],
    ] as const),
  )
  sign(
    {
      ...{ text: both("OPEN ALL NIGHT", "ABIERTO DE NOCHE"), ink: "#8fd8ff" },
      ...{ font: "plain", glow: 2, channel: "dying" },
    },
    ...([
      [0, 2.5, 0.17],
      [2.8, 0.36],
    ] as const),
  )
  m.with({ glow: 2.6, channel: "neon" }, () =>
    m.rod(
      [
        [-1.66, 2.24, 0.17],
        [1.66, 2.24, 0.17],
        [1.66, 3.66, 0.17],
        [-1.66, 3.66, 0.17],
        [-1.66, 2.24, 0.17],
      ],
      0.03,
      NEON.pink,
      4,
    ),
  )
  shine([0, 2, 0.8], NEON.pink, 1.9, 7.5, { channel: "neon" })
}

const priceSign: Make = (tools, w) => {
  const { m, sign, shine } = tools
  m.with({ gloss: 0.6 }, () => {
    for (const x of [-0.7, 0.7])
      m.box([x, 0, 0], [0.14, 2.9, 0.14], P.steel, { soft: 0.02 })
    m.box([0, 1.3, 0], [w + 0.5, 1.9, 0.26], 0x2f6fae, { soft: 0.06 })
  })
  sign(
    {
      ...{ text: both("LAST GAS", "ÚLTIMA GASOLINA"), ink: "#ffffff" },
      ...{ board: "#c43a34", font: "wide", glow: 1 },
    },
    ...([
      [0, 2.8, 0.15],
      [w + 0.3, 0.56],
    ] as const),
  )
  sign(
    {
      text: both(
        "REGULAR  1.09|DIESEL  .97|ICE  FREE",
        "NORMAL  1.09|GASÓLEO  .97|HIELO  GRATIS",
      ),
      ...{ ink: "#23262e", board: "#eef2f4", font: "plain", glow: 0.8 },
    },
    ...([
      [0, 1.92, 0.15],
      [w + 0.2, 1.06],
    ] as const),
  )
  shine([0, 1.6, 0.8], FROST, 1.3, 5.5)
}

const telephonePole: Make = ({ m }, _w, _d, seed) => {
  m.with({ layer: "planks" }, () => {
    m.post([0, 0, 0], 0.13, 5.2, 0x5a4636, { top: 0.09, sides: 7 })
    m.box([0, 4.6, 0], [0.12, 0.12, 2], 0x5a4636, { soft: 0.02 })
  })
  for (const z of [-0.85, -0.4, 0.4, 0.85])
    m.post([0, 4.72, z], 0.04, 0.12, P.teal, { sides: 5 })
  if (mess(seed) > 0.4)
    m.lying([0.02, 0.013, 0.5], [0.3, 0.4], P.cream, mess(seed + 1))
}

const pine: Make = ({ m }, _w, _d, seed) => {
  const tall = 6.4 + mess(seed) * 3.4
  const lean = (mess(seed + 20) - 0.5) * 0.3
  const green = mixed(0x1d3b33, 0x2c4a3c, mess(seed + 9))
  m.post([0, 0, 0], 0.26, 2.2, P.bark, { sides: 7, top: 0.18 })
  for (let by = 0; by < 5; by += 1) {
    const wide = (1.55 - by * 0.27) * (0.85 + mess(seed + by) * 0.3)
    m.lathe(
      [(lean * by) / 5, 1.3 + (by * tall) / 6.4, (lean * by) / 7],
      [
        [wide, 0],
        [wide * 0.42, tall * 0.13],
        [0.05, tall * 0.29],
        [0, tall * 0.3],
      ],
      ...([mixed(green, 0x4a7a5c, by * 0.09), 8] as const),
    )
  }
  // Moss and ferns about its foot
  m.with({ layer: "grass" }, () =>
    m.ball([0, 0, 0], [0.42, 0.16, 0.42], 0x4d6b38, 7, 4),
  )
  if (mess(seed + 3) > 0.5) fern({ m }, 0.55, 0.35, seed)
}

/** Leaves that bend out from one spot. */
const fern = ({ m }: Pick<Tools, "m">, x: number, z: number, seed: number) => {
  for (let i = 0; i < 6; i += 1) {
    const way = (i / 6) * Math.PI * 2 + mess(seed + i)
    const long = 0.4 + mess(seed + i * 3) * 0.25
    const [dx, dz] = [Math.cos(way), Math.sin(way)]
    m.flap(
      [x - dz * 0.08, 0.02, z + dx * 0.08],
      [x + dz * 0.08, 0.02, z - dx * 0.08],
      [x + dx * long, 0.36, z + dz * long],
      mixed(0x3f6a3a, 0x5d8a48, mess(seed + i * 7)),
    )
  }
}

const BARK = 0x5a4334
const CUT_WOOD = 0xc99a62

/** A trunk that lies along x, with moss on it. */
const trunk = (
  { m }: Pick<Tools, "m">,
  long: number,
  r: number,
  at: Vec = [0, 0, 0],
  color = BARK,
) => {
  const [x, y, z] = at
  m.with({ layer: "planks" }, () =>
    m.rod(
      [
        [x - long / 2, y + r, z],
        [x + long / 2, y + r, z],
      ],
      r,
      color,
      9,
    ),
  )
  for (const side of [-1, 1])
    m.ball(
      [x + (side * long) / 2, y + r, z],
      [0.03, r * 0.94, r * 0.94],
      CUT_WOOD,
      9,
      6,
    )
}

const log: Make = along(({ m }, w, d, seed) => {
  trunk({ m }, w, d / 2)
  m.with({ layer: "grass" }, () => {
    for (let i = 0; i < 4; i += 1)
      m.ball(
        [(mess(seed + i) - 0.5) * w * 0.8, d * 0.86, 0],
        [0.3 + mess(seed + i + 9) * 0.4, 0.1, d * 0.34],
        0x5d7a3a,
        7,
        4,
      )
  })
  fern({ m }, w * 0.3, d * 0.75, seed)
})

const stump: Make = ({ m }, w, _d, seed) => {
  m.with({ layer: "planks" }, () =>
    m.post([0, 0, 0], w * 0.52, 0.5, BARK, { sides: 9, top: w * 0.4 }),
  )
  m.post([0, 0.49, 0], w * 0.38, 0.03, CUT_WOOD, { sides: 9 })
  fern({ m }, -w * 0.5, w * 0.4, seed)
}

const campfire: Make = ({ m, shine }, w) => {
  for (let i = 0; i < 9; i += 1) {
    const way = (i / 9) * Math.PI * 2
    m.ball(
      [Math.cos(way) * w * 0.44, 0.08, Math.sin(way) * w * 0.44],
      ...([[0.15, 0.13, 0.14], 0x77767f, 6, 4] as const),
    )
  }
  for (const turn of [0.2, 1.4, 2.5])
    m.at({ turn }, () => trunk({ m }, w * 0.62, 0.055, [0, 0.05, 0], P.dark))
  m.with({ glow: 2.6, channel: "dying" }, () =>
    m.ball([0, 0.08, 0], [0.2, 0.08, 0.2], 0xff6a24, 8, 5),
  )
  shine([0, 0.5, 0.1], 0xff8a3c, 1.3, 5, { channel: "dying" })
}

/** Split, and stacked higher than one can see over. */
const logPile: Make = along(({ m }, w, d, seed) => {
  const r = 0.15
  for (let line = 0; line < 6; line += 1)
    for (let x = -w / 2 + r + (line % 2) * r; x < w / 2 - r / 2; x += 2 * r)
      m.with({ layer: "planks" }, () => {
        const color = mixed(CUT_WOOD, 0x8a6442, mess(seed + x * 7 + line))
        m.box([x, line * 0.26, 0], [0.27, 0.25, d * 0.92], color, {
          soft: 0.09,
        })
      })
  for (const x of [-w / 2, w / 2])
    m.box([x, 0, 0], [0.1, 1.75, d], BARK, { soft: 0.02 })
  m.with({ layer: "roof" }, () =>
    m.box([0, 1.72, 0], [w + 0.4, 0.09, d + 0.5], 0x4d4a46, { soft: 0.02 }),
  )
})

/** Carved into a slab of a trunk, by somebody who had the time. */
const carvedSign: Make = ({ m, sign, shine }, w) => {
  for (const x of [-w * 0.42, w * 0.42])
    m.with({ layer: "planks" }, () =>
      m.post([x, 0, 0], 0.13, 2, BARK, { sides: 7, top: 0.11 }),
    )
  m.with({ layer: "planks" }, () => {
    m.box([0, 0.7, 0], [w, 1.15, 0.16], 0x7a5434, { soft: 0.07 })
    m.box([0, 1.88, 0], [w * 1.08, 0.1, 0.5], 0x4a382c, { soft: 0.03 })
  })
  m.with({ layer: "grass" }, () =>
    m.ball([-w * 0.2, 1.96, 0], [0.6, 0.07, 0.26], 0x5c7a3c, 8, 4),
  )
  sign(
    {
      text: both(
        "FIR HOLLOW|WELCOMES YOU|TOWNSPEOPLE: 412 - SOME",
        "FIR HOLLOW|LE DA LA BIENVENIDA|VECINOS: 412 - ALGUNOS",
      ),
      ...{ ink: "#f0dfb4", board: "#6e4a2e", font: "wide", glow: 0.25 },
    },
    ...([
      [0, 1.27, 0.1],
      [w * 0.94, 1],
    ] as const),
  )
  // A lamp for it, which has a timer
  shine([0, 0.9, 0.9], AMBER, 1, 4)
  m.with({ glow: 2 }, () =>
    m.ball([0, 0.08, 0.7], [0.1, 0.07, 0.1], AMBER, 7, 5),
  )
}

/** Painted by hand, on boards of any length. */
const arrowSign: Make = ({ m, sign }, w) => {
  m.with({ layer: "planks" }, () =>
    m.post([0, 0, 0], 0.09, 2.5, BARK, { sides: 6 }),
  )
  for (const [text, y, x, wide] of [
    [both("<- PIE", "<- TARTA"), 2.1, -0.18, 1.2],
    [both("GAS ->", "GASOLINA ->"), 1.72, 0.14, 1.3],
    [both("SLEEP", "DORMIR"), 1.34, 0, 0.9],
  ] as const) {
    m.with({ layer: "planks" }, () =>
      m.box([x, y - 0.15, 0.08], [wide * (w / 1.4), 0.3, 0.05], 0x8a6442, {
        soft: 0.02,
      }),
    )
    sign(
      { text, ink: "#f4ead2", font: "hand", glow: 0.2 },
      [x, y, 0.115],
      [wide * (w / 1.4) * 0.92, 0.26],
    )
  }
}

/** What the logs were on, with those that stayed on it. */
const logTrailer: Make = along((tools, w, d, seed) => {
  const { m } = tools
  m.with({ gloss: 0.5 }, () => {
    m.box([0, 0.55, 0], [w, 0.18, d * 0.4], P.iron, { soft: 0.02 })
    for (const x of [-w * 0.4, 0, w * 0.4])
      for (const z of [-1, 1])
        m.box([x, 0.55, (z * d) / 2], [0.12, 1.5, 0.1], 0x7a4630, {
          soft: 0.02,
        })
  })
  for (const [y, z] of [
    [0.7, -0.7],
    [0.7, 0],
    [0.7, 0.7],
    [1.3, -0.35],
    [1.3, 0.36],
  ] as const)
    trunk(tools, w * (0.96 + mess(seed + z * 5 + y) * 0.1), 0.33, [0, y, z])
  for (const x of [-0.38, -0.2, 0.34])
    for (const z of [-1, 1])
      m.at({ x: x * w, z: z * (d / 2 - 0.1), turn: z > 0 ? 0 : 2 }, () =>
        wheelAt(tools, [0, 0, 0], 0.4, 0.3),
      )
})

/** For two, with a lamp in it that nobody has put out. */
const campTent: Make = ({ m, shine }, w, d) => {
  const [half, tall] = [w / 2, 1.5]
  const [f, n] = [d / 2, -d / 2]
  m.with({ glow: 0.35 }, () => {
    for (const side of [1, -1] as const)
      m.patch(
        side === 1
          ? [
              [half, 0, f],
              [half, 0, n],
              [0, tall, n],
              [0, tall, f],
            ]
          : [
              [-half, 0, n],
              [-half, 0, f],
              [0, tall, f],
              [0, tall, n],
            ],
        0xa8743a,
      )
    m.flap([-half, 0, f], [0, 0, f], [0, tall, f], 0x966530)
    m.flap([0, 0, n], [-half, 0, n], [0, tall, n], 0xa8743a)
  })
  m.with({ glow: 1.5 }, () =>
    m.flap([0, 0, f], [half, 0, f], [0, tall, f], AMBER),
  )
  shine([half * 0.3, 0.7, f + 0.5], AMBER, 0.9, 4)
}

/** What was once worth stopping for, and has hung there in the sun since. */
const BOARDS = [
  {
    text: both("REAL PIE|2 MILES BACK", "PASTEL DE VERDAD|HACE 3 KM"),
    ...{ ink: "#8a5a4a", board: "#cfc2a4" },
  },
  {
    text: both("SMILE!|YOU'RE ALMOST THERE", "¡SONRÍA!|YA CASI HA LLEGADO"),
    ...{ ink: "#5a6f80", board: "#c2c4b4" },
  },
] as const
const billboard: Make = (tools, w, d, seed) => {
  const { m, sign, shine } = tools
  for (const x of [-w * 0.36, w * 0.36])
    m.with({ layer: "planks" }, () => {
      m.box([x, 0, -0.05], [0.18, 3.4, 0.18], 0x5a4636, { soft: 0.02 })
    })
  m.with({ layer: "planks" }, () =>
    m.box([0, 1.5, 0], [w, 2.3, Math.min(d, 0.22)], 0x8f8468, { soft: 0.03 }),
  )
  sign(
    { ...BOARDS[Math.round(seed) % 2], font: "grand", rim: "#a89a78" },
    ...([
      [0, 2.66, Math.min(d, 0.22) / 2 + 0.02],
      [w - 0.3, 2],
    ] as const),
  )
  m.with({ glow: 1.4, channel: "dying" }, () =>
    m.box([w * 0.2, 1.42, 0.5], [0.3, 0.08, 0.12], 0xffe8c0, { soft: 0 }),
  )
  shine([w * 0.2, 1.7, 0.8], 0xffe0b0, 0.8, 3.6, { channel: "dying" })
}

/** From here on south one is nearly home: the lamps are warm there. */
const HOME_FROM = 45
const streetlight: Make = ({ m, shine }, _w, _d, seed) => {
  const isHome = m.placeOf([0, 0, 0])[2] > HOME_FROM
  const channel = !isHome && mess(seed) > 0.5 ? "dying" : "steady"
  const color = isHome ? AMBER : COLD
  m.with({ gloss: 0.6 }, () => {
    m.post([0, 0, 0], 0.1, 4, P.steel, { top: 0.06, sides: 7 })
    m.rod(
      [
        [0, 3.9, 0],
        [0.2, 4.2, 0.2],
        [0.8, 4.3, 0.8],
      ],
      ...([0.045, P.steel, 5] as const),
    )
  })
  m.with({ glow: 3, channel }, () =>
    m.box([0.9, 4.16, 0.9], [0.4, 0.1, 0.4], color, { soft: 0.03 }),
  )
  shine([0.7, 2.6, 0.7], color, isHome ? 2 : 1.6, isHome ? 8.5 : 7.5, {
    channel,
  })
}

const lift: Make = (tools, w, d, seed) => {
  const { m } = tools
  m.with({ gloss: 0.7 }, () => {
    for (const x of [-1, 1]) {
      m.box([x * (w / 2 - 0.08), 0, 0], [0.2, 2.1, 0.32], 0xd8a030, {
        soft: 0.02,
      })
      m.box([x * (w / 2 - 0.4), 0.98, 0], [0.7, 0.08, d * 0.5], P.steel, {
        soft: 0,
      })
    }
  })
  // As high as somebody left it
  m.at({ y: 0.92 }, () => car(tools, w * 0.84, d * 0.9, seed))
  m.lying([0.1, 0.014, 0.3], [1.1, 1.5], 0x201e24, 0.3)
}

const workbench: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  m.with({ layer: "planks" }, () => {
    m.box([0, 0.72, 0], [w, 0.1, d], 0x8a6238, { soft: 0.02 })
    for (const x of [-1, 1])
      m.box([x * (w / 2 - 0.2), 0, 0], [0.24, 0.72, d - 0.1], 0x6a4a2c, {
        soft: 0,
      })
  })
  m.with({ gloss: 1 }, () => {
    for (let i = 0; i < 7; i += 1)
      m.box(
        [-w / 2 + 0.3 + i * 0.44, 0.82, (mess(seed + i) - 0.5) * d * 0.5],
        [0.06 + mess(seed + i + 3) * 0.3, 0.05, 0.06],
        ...([
          pick([P.steel, P.red, P.dark], seed + i),
          { soft: 0.01 },
        ] as const),
      )
    m.box([w * 0.3, 0.82, 0], [0.34, 0.22, 0.24], P.red, { soft: 0.03 })
  })
  m.with({ glow: 1.6 }, () =>
    m.box([-w * 0.2, 1.4, -d * 0.3], [0.5, 0.05, 0.08], 0xffe2b0, { soft: 0 }),
  )
  shine([-w * 0.2, 1.4, 0.2], 0xffd8a0, 1, 3.6)
}

/** The back of a truck, along x, as long as a house */
const trailer: Make = along((tools, w, d) => {
  const { m, sign } = tools
  m.with({ gloss: 0.6 }, () => {
    m.box([0, 0.62, 0], [w, 2.1, d], 0xd9dde2, { soft: 0.05 })
    m.box([0, 0.5, 0], [w, 0.14, d * 0.7], P.iron, { soft: 0 })
    for (let x = -w / 2 + 0.4; x < w / 2; x += 0.6)
      m.box([x, 0.7, 0], [0.04, 1.94, d + 0.03], 0xb4bac4, { soft: 0 })
  })
  sign(
    {
      text: both("FRESH|EVERY DAY", "FRESCO|CADA DÍA"),
      ...{ ink: "#b5483c", board: "#e4e2da", font: "wide" },
    },
    ...([
      [0, 1.75, d / 2 + 0.04],
      [w * 0.6, 1.2],
    ] as const),
  )
  for (const x of [-0.38, -0.24, 0.34])
    for (const z of [-1, 1])
      m.at({ x: x * w, z: z * (d / 2 - 0.12), turn: z > 0 ? 0 : 2 }, () =>
        wheelAt(tools, [0, 0, 0], 0.4, 0.3),
      )
})

const truckCab: Make = along((tools, w, d) => {
  const { m, shine } = tools
  const red = 0xb0382e
  m.with({ gloss: 0.9 }, () => {
    m.box([-w * 0.16, 0.5, 0], [w * 0.5, 1.9, d * 0.92], red, { soft: 0.16 })
    m.box([w * 0.26, 0.5, 0], [w * 0.42, 0.9, d * 0.74], red, { soft: 0.16 })
    m.box([w * 0.48, 0.3, 0], [0.16, 0.4, d * 0.94], CHROME, { soft: 0.04 })
    m.box([w * 0.47, 0.66, 0], [0.08, 0.6, d * 0.44], CHROME, { soft: 0.02 })
    for (const z of [-1, 1])
      m.post([-w * 0.4, 0.5, z * d * 0.42], 0.08, 2.5, CHROME)
  })
  m.with({ gloss: 1 }, () => {
    m.box([w * 0.09, 1.5, 0], [0.08, 0.6, d * 0.74], 0x26304c, { soft: 0.02 })
    m.box([-w * 0.06, 1.5, 0], [w * 0.2, 0.5, d * 0.94], 0x26304c, {
      soft: 0.02,
    })
  })
  for (const x of [-0.32, 0.3])
    for (const z of [-1, 1])
      m.at({ x: x * w, z: z * (d / 2 - 0.12), turn: z > 0 ? 0 : 2 }, () =>
        wheelAt(tools, [0, 0, 0], 0.4, 0.3),
      )
  // One of its lights is still on, for the whole road to see.
  m.with({ glow: 3, channel: "dying" }, () =>
    m.ball([w * 0.49, 0.86, d * 0.34], [0.07, 0.13, 0.13], 0xfff0c8, 8, 5),
  )
  shine([w * 0.62, 0.9, d * 0.34], 0xffeccc, 1.7, 6.5, { channel: "dying" })
})

const patrolCar: Make = along((tools, w, d) => {
  const { m, shine } = tools
  m.at({ turn: 1 }, () => {
    m.with({ gloss: 0.8 }, () => {
      m.box([0, 0.24, 0], [d, 0.46, w], 0x20242e, { soft: 0.14 })
      m.box([0, 0.26, 0], [d + 0.02, 0.4, w * 0.36], P.white, { soft: 0.02 })
      m.box([0, 0.68, -w * 0.06], [d * 0.84, 0.42, w * 0.48], P.white, {
        soft: 0.14,
      })
      m.box([0, 0.74, -w * 0.06], [d * 0.86, 0.25, w * 0.38], 0x26304c, {
        soft: 0.03,
      })
    })
    for (const x of [-1, 1])
      for (const z of [-0.31, 0.31])
        m.at({ x: x * (d / 2 - 0.08), z: z * w, turn: x }, () =>
          wheelAt(tools, [0, 0, 0], 0.27, 0.2),
        )
    for (const [x, color] of [
      [-0.26, 0xff3a30],
      [0.26, 0x4a7aff],
    ] as const)
      m.with({ glow: 3.2, channel: x < 0 ? "dying" : "neon" }, () =>
        m.box([x, 1.1, -w * 0.06], [0.44, 0.13, 0.2], color, { soft: 0.03 }),
      )
  })
  shine([0, 1.2, 0.5], 0xff4a40, 1.2, 5, { channel: "dying" })
  shine([0, 1.2, -0.5], 0x5a86ff, 1, 5, { channel: "neon" })
})

export const ROADSIDE_THINGS: Readonly<Partial<Record<ThingKind, Make>>> = {
  ...{ lunchCounter, pies, hatch, boothTable, boothBack, jukebox },
  ...{ grill, prep, shopCounter, iceBox, barrier, dumpster },
  ...{ fuelPump, canopyPost, dinerSign, priceSign, telephonePole, pine },
  ...{ billboard, streetlight, lift, workbench },
  ...{ trailer, truckCab, patrolCar },
  ...{ log, stump, campfire, logPile, logTrailer, campTent },
  ...{ carvedSign, arrowSign },
}
