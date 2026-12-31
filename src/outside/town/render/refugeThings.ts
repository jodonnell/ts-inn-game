import type { House, ThingKind } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT as P, pick, type Tools } from "./building"
import type { Vec } from "./mason"
import { bendTubes } from "./neonTubes"
import type { Make } from "./streetThings"

/*
 * What those who hold out in the diner have made of it: a fire in a barrel, beds in the booths,
 * boards on the windows and lanterns wherever one needs light.
 */

const [FLAME, EMBER, LANTERN] = [0xffa01e, 0xff5a14, 0xffa648]
const [BOARD, GRIMY, CONCRETE] = [0x5a4030, 0x3a3432, 0x87827e]
const BLANKETS = [0x8d8a8c, 0x9a8676, 0x76808e, 0x8a7672]

const lantern = ({ m, shine }: Tools, [x, y, z]: Vec, power = 1.7) => {
  m.with({ gloss: 0.6 }, () => {
    m.post([x, y, z], 0.1, 0.06, GRIMY)
    m.post([x, y + 0.27, z], 0.08, 0.06, GRIMY)
    m.rod(
      [
        [x - 0.08, y + 0.3, z],
        [x, y + 0.44, z],
        [x + 0.08, y + 0.3, z],
      ],
      ...([0.012, GRIMY, 4] as const),
    )
  })
  m.with({ glow: 2.6 }, () => m.post([x, y + 0.06, z], 0.07, 0.21, 0xffc870))
  shine([x, y + 0.5, z + 0.1], LANTERN, power, 5)
}

const mug = ({ m }: Tools, [x, y, z]: Vec) =>
  m.post([x, y, z], 0.055, 0.1, P.cream)

const fireBarrel: Make = ({ m, shine }, w) => {
  m.with({ layer: "worn", gloss: 0 }, () => {
    // Soot on the floor all round it
    const r = w * 0.95
    m.patch(
      [
        [-r, 0.012, r],
        [r, 0.012, r],
        [r, 0.012, -r],
        [-r, 0.012, -r],
      ],
      ...([0x1c1512, undefined, undefined, [0.75, 0.75, 0.75, 0.75]] as const),
    )
  })
  m.with({ gloss: 0.25 }, () => {
    m.post([0, 0, 0], 0.4, 0.82, 0x6a4430)
    for (const y of [0.1, 0.4, 0.74]) m.post([0, y, 0], 0.425, 0.07, 0x4a322a)
  })
  // The fire stands out of it, wide below and thin above.
  m.with({ glow: 3, channel: "dying" }, () =>
    m.ball([0, 0.83, 0], [0.35, 0.07, 0.35], EMBER, 10, 5),
  )
  for (const [x, z, high, wide, color] of [
    [0, 0, 0.62, 0.17, FLAME],
    [0.17, 0.06, 0.4, 0.12, 0xff7a18],
    [-0.16, 0.1, 0.46, 0.13, 0xff8418],
    [0.02, -0.17, 0.36, 0.12, 0xff6a14],
  ] as const)
    m.with({ glow: 0.75 }, () =>
      m.lathe(
        [x, 0.82, z],
        [
          [wide, 0],
          [wide * 1.05, high * 0.25],
          [wide * 0.55, high * 0.65],
          [0.01, high],
        ],
        ...([color, 7] as const),
      ),
    )
  // Blocks to put one's feet on, or a pot
  for (const [i, turn] of [0.5, 1.7, 3.4, 5].entries())
    m.at(
      { x: Math.cos(turn) * 0.72, z: Math.sin(turn) * 0.72, turn: i },
      () => {
        m.box([0, 0, 0], [0.36, 0.19, 0.18], CONCRETE, { soft: 0.02 })
        for (const x of [-0.08, 0.08])
          m.box([x, 0.18, 0], [0.11, 0.016, 0.1], 0x4a4644, { soft: 0 })
      },
    )
  shine([0, 1.1, 0.1], 0xff9440, 1.7, 7)
}

const crateSeat: Make = ({ m }, w, d) => {
  m.with({ layer: "planks" }, () => {
    m.box([0, 0, 0], [w, 0.34, d], 0x6e4c34, { soft: 0.02 })
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05])
      m.box([x, 0, d / 2], [0.08, 0.35, 0.03], 0x7e5a3e, { soft: 0 })
  })
}

/** A mattress on a pallet, with a blanket that somebody has lain under. */
const bedroll: Make = ({ m }, w, d, seed) => {
  const color = pick(BLANKETS, seed)
  m.with({ layer: "planks" }, () =>
    m.box([0, 0, 0], [w, 0.16, d], BOARD, { soft: 0.02 }),
  )
  m.box([0, 0.16, 0], [w - 0.06, 0.24, d - 0.08], 0xa89a8a, { soft: 0.08 })
  m.box([0, 0.36, d * 0.13], [w, 0.12, d * 0.66], color, { soft: 0.06 })
  m.box(
    [0.02, 0.43, -d * 0.17],
    [w - 0.02, 0.1, 0.3],
    mixed(color, 0xffffff, 0.14),
    {
      soft: 0.05,
    },
  )
  for (const x of [-0.34, 0, 0.3])
    m.box(
      [x * w, 0.475, d * 0.2],
      [0.05, 0.012, d * 0.5],
      mixed(color, 0, 0.3),
      {
        soft: 0,
      },
    )
  m.ball([0, 0.48, -d * 0.35], [w * 0.34, 0.11, 0.22], 0xb8aa98, 9, 5)
}

const airMachine: Make = (tools, w, d) => {
  const { m, shine } = tools
  const STEEL = 0x7b7f82
  m.with({ gloss: 0.45 }, () => {
    m.box([0, 0.08, 0], [w, 1.72, d], STEEL, { soft: 0.09 })
    m.box([0, 0, 0], [w * 0.92, 0.1, d * 0.9], GRIMY, { soft: 0 })
    m.box([-w * 0.1, 1.8, 0], [w * 0.5, 0.2, d * 0.6], 0x65696c, { soft: 0.05 })
    m.box([-w * 0.14, 0.42, d / 2], [w * 0.52, 0.94, 0.06], GRIMY, {
      soft: 0.03,
    })
    m.box([w * 0.34, 0.5, d / 2], [w * 0.18, 0.7, 0.08], 0x5b5f62, {
      soft: 0.03,
    })
  })
  // What glows in it, behind a grille
  m.with({ glow: 0.9, channel: "dying" }, () =>
    m.box([-w * 0.14, 0.5, d / 2 + 0.03], [w * 0.43, 0.78, 0.03], LANTERN, {
      soft: 0,
    }),
  )
  for (let i = 0; i < 6; i += 1)
    m.box(
      [-w * 0.14, 0.52 + i * 0.145, d / 2 + 0.06],
      ...([[w * 0.45, 0.035, 0.03], GRIMY, { soft: 0 }] as const),
    )
  for (let i = 0; i < 5; i += 1)
    m.box(
      [-w * 0.14 + (i - 2) * w * 0.1, 0.5, d / 2 + 0.06],
      ...([[0.03, 0.8, 0.03], GRIMY, { soft: 0 }] as const),
    )
  m.with({ glow: 3, channel: "dying" }, () =>
    m.ball([w * 0.34, 1.5, d / 2 + 0.03], [0.06, 0.06, 0.04], 0x6aff8a, 6, 4),
  )
  // The duct, in rings, up and away
  const duct: readonly Vec[] = [
    [-w * 0.1, 1.95, 0],
    [-w * 0.02, 2.2, 0],
    [w * 0.12, 2.4, -0.08],
    [w * 0.12, 2.64, -0.16],
  ]
  m.with({ gloss: 0.3 }, () => {
    m.rod(duct, 0.2, 0x6c6a68, 9)
    for (const [x, y, z] of duct)
      m.post([x, y - 0.03, z], 0.235, 0.06, 0x55524f)
  })
  shine([-w * 0.14, 1, d / 2 + 0.5], LANTERN, 0.7, 2.8, { channel: "dying" })
}

/** A door on two crates, with old screens on it, and all that one flies a drone with. */
const droneDesk: Make = ({ m, shine }, w, d) => {
  const [CASE, SCREEN, DARK] = [0xb8ac92, 0x8fe8c8, 0x23262a]
  const [back, top] = [-d / 2, 0.72]
  m.with({ layer: "planks" }, () => {
    for (const x of [-w * 0.36, w * 0.36])
      m.box([x, 0, -0.04], [0.42, 0.66, d * 0.7], 0x6e4c34, { soft: 0.02 })
    m.box([0, 0.66, 0], [w, 0.06, d], 0x7e5a3e, { soft: 0.01 })
  })
  // The large one shows what the drone sees, and the small one how it is.
  const screen = (x: number, wide: number, high: number, turn: number) =>
    m.at({ x, z: back + 0.3, turn }, () => {
      m.box([0, top, -0.06], [wide, high, 0.4], CASE, { soft: 0.04 })
      m.box([0, top + 0.05, 0.15], [wide * 0.88, high * 0.84, 0.03], DARK, {
        soft: 0.02,
      })
      m.with({ glow: 1.7 }, () =>
        m.box(
          [0, top + 0.09, 0.165],
          ...([
            [wide * 0.76, high * 0.7, 0.02],
            SCREEN,
            { soft: 0.02 },
          ] as const),
        ),
      )
    })
  screen(-w * 0.14, 0.78, 0.64, 0.06)
  screen(w * 0.32, 0.46, 0.4, -0.25)
  // Keys, the stick, and something to drink
  m.box([-w * 0.16, top, d * 0.26], [0.62, 0.05, 0.22], 0xcfc4a8, {
    soft: 0.015,
  })
  m.box([w * 0.2, top, d * 0.26], [0.22, 0.07, 0.22], DARK, { soft: 0.02 })
  m.rod(
    [
      [w * 0.2, top + 0.06, d * 0.26],
      [w * 0.22, top + 0.25, d * 0.23],
    ],
    ...([0.022, DARK, 5] as const),
  )
  m.ball([w * 0.22, top + 0.27, d * 0.23], [0.05, 0.05, 0.05], 0xc8402e, 7, 5)
  m.post([w * 0.4, top, d * 0.3], 0.055, 0.1, P.cream)
  // What it talks to the drone with, up the wall
  m.rod(
    [
      [-w * 0.44, top, back + 0.08],
      [-w * 0.44, 2.05, back + 0.08],
    ],
    ...([0.02, 0x9a968e, 5] as const),
  )
  for (const [y, long] of [
    [1.7, 0.34],
    [1.84, 0.26],
    [1.98, 0.18],
  ])
    m.rod(
      [
        [-w * 0.44 - long / 2, y, back + 0.08],
        [-w * 0.44 + long / 2, y, back + 0.08],
      ],
      ...([0.013, 0x9a968e, 4] as const),
    )
  shine([-w * 0.1, 1.15, d / 2 + 0.2], SCREEN, 1.1, 3.2)
}

/** How high its boards are, for what lies on them. */
export const BOARDS = [0.18, 0.78, 1.36] as const
const THICK = 0.06

/** Where all that they have is kept: what lies on it is drawn by who knows how much there is. */
const storeShelf: Make = (tools, w, d) => {
  const { m } = tools
  m.with({ layer: "planks" }, () => {
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
      m.box([x, 0, 0], [0.08, BOARDS[2], d], 0x5e4230, { soft: 0.01 })
    m.box([0, 0, -d / 2 + 0.02], [w - 0.1, BOARDS[2], 0.03], 0x3c2a20, {
      soft: 0,
    })
    for (const top of BOARDS)
      m.box([0, top - THICK, 0], [w, THICK, d], 0x7e5a3e, { soft: 0.01 })
  })
  lantern(tools, [0, BOARDS[2], 0], 1.9)
}

/** With all on it that somebody mends things with. */
const toolBench: Make = (tools, w, d) => {
  const { m } = tools
  const top = 0.86
  m.with({ layer: "planks" }, () => {
    for (const x of [-w * 0.44, w * 0.44])
      for (const z of [-d * 0.36, d * 0.36])
        m.box([x, 0, z], [0.13, top - 0.1, 0.13], 0x5e4230, { soft: 0.01 })
    m.box([0, 0.2, 0], [w * 0.9, 0.05, d * 0.8], 0x5e4230, { soft: 0.01 })
    m.box([0, top - 0.1, 0], [w, 0.1, d], 0x93704c, { soft: 0.02 })
    // What the tools hang on
    m.box([0, top, -d / 2 + 0.03], [w, 0.62, 0.05], 0x6e4c34, { soft: 0.01 })
  })
  m.with({ gloss: 0.5 }, () => {
    // Saw, spanners and a hammer
    m.box([-0.8, top + 0.28, -d / 2 + 0.08], [0.46, 0.15, 0.02], 0xb4b9bc)
    m.box([-1.02, top + 0.24, -d / 2 + 0.09], [0.12, 0.22, 0.04], 0xb23a2c)
    for (const [i, long] of [0.4, 0.34, 0.28].entries())
      m.box(
        [-0.35 + i * 0.13, top + 0.52 - long, -d / 2 + 0.08],
        ...([[0.045, long, 0.02], 0xa8adb0] as const),
      )
    m.box([0.22, top + 0.12, -d / 2 + 0.08], [0.05, 0.4, 0.04], 0xb98a4a)
    m.box([0.22, top + 0.46, -d / 2 + 0.09], [0.22, 0.1, 0.07], 0x50565a)
    // A vice, and the box they are kept in
    m.box([-0.86, top, 0.2], [0.24, 0.1, 0.24], 0x3f6a78, { soft: 0.02 })
    m.box([-0.86, top + 0.1, 0.12], [0.26, 0.13, 0.07], 0x3f6a78)
    m.box([-0.86, top + 0.1, 0.27], [0.26, 0.13, 0.07], 0x3f6a78)
    m.rod(
      [
        [-0.86, top + 0.15, 0.3],
        [-0.86, top + 0.15, 0.46],
      ],
      ...([0.02, 0xb4b9bc, 6] as const),
    )
    m.box([0.62, 0.25, 0.02], [0.66, 0.3, 0.36], 0xb23a2c, { soft: 0.03 })
    m.box([0.62, 0.57, 0.02], [0.3, 0.05, 0.05], 0x33363a, { soft: 0.02 })
    // Half a drone
    m.box([0.1, top + 0.04, 0.08], [0.24, 0.1, 0.2], 0x2f343c, { soft: 0.03 })
    for (const [x, z] of [
      [-0.12, -0.06],
      [0.32, -0.06],
      [0.32, 0.24],
    ]) {
      m.box([x, top + 0.07, z], [0.05, 0.05, 0.05], 0x4a4f5a)
      m.post([x, top + 0.13, z], 0.12, 0.012, 0x9aa2ae)
    }
  })
  lantern(tools, [0.95, top, 0.02], 2.1)
}

export const REFUGE_THINGS: Partial<Record<ThingKind, Make>> = {
  ...{ fireBarrel, crateSeat, bedroll, airMachine },
  ...{ droneDesk, storeShelf, toolBench },
}

/** A window with boards nailed over it any way, and what light gets in between them. */
const boarded = (
  { m, shine }: Tools,
  x: number,
  wide: number,
  seed: number,
) => {
  m.box([x, 0.98, 0], [wide + 0.2, 1.3, 0.05], 0x4a3426, { soft: 0.01 })
  m.with({ glow: 0.85 }, () =>
    m.box([x, 1.08, 0.02], [wide, 1.1, 0.05], 0xffcf8a, { soft: 0 }),
  )
  m.with({ layer: "planks" }, () => {
    for (let i = 0; i < 4; i += 1) {
      const y = 1.1 + i * 0.29
      const lean = (mess(seed + i) - 0.5) * 0.24
      m.rod(
        [
          [x - wide / 2 - 0.08, y + 0.08 - lean, 0.1],
          [x + wide / 2 + 0.08, y + 0.08 + lean, 0.1],
        ],
        ...([0.105, mixed(BOARD, 0, mess(seed * 3 + i) * 0.3), 4] as const),
      )
    }
  })
  shine([x, 1.2, 0.9], 0xffc070, 0.45, 2.6)
}

/** The wall behind the counter, from the inside. Along it is x, and into the room is z. */
const backWall = (tools: Tools, long: number, house: number) => {
  const { m } = tools
  const many = Math.round(long / 0.5)
  m.with({ layer: "planks", house }, () => {
    for (let i = 0; i < many; i += 1)
      m.box(
        [((i + 0.5) / many) * long, 0, 0],
        [long / many - 0.02, 2.56 - mess(i) * 0.05, 0.08],
        mixed(0x5a4a40, 0x33292a, mess(i * 7 + 1)),
        { soft: 0 },
      )
  })
}

/** Everything in there that nobody walks into, from the diner's north-west corner on. */
export const dressRefuge = (
  tools: Tools,
  { x, y, width }: House,
  house: number,
) => {
  const { m, shine } = tools
  // What the floor has been through
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (let i = 0; i < 9; i += 1)
      for (let k = 0; k < 4; k += 1) {
        const [l, t] = [x + i * 2, y + 5.1 + k * 1.95]
        const by = [0, 1, 2, 3].map(
          (n) => 0.74 + mess(i * 9 + k * 31 + n) * 0.22,
        )
        m.patch(
          [
            [l, 0.01, t + 1.95],
            [l + 2, 0.01, t + 1.95],
            [l + 2, 0.01, t],
            [l, 0.01, t],
          ],
          ...([0x4a382e, undefined, undefined] as const),
          [by[0], by[1], by[2], by[3]],
        )
      }
  })
  m.at({ x, z: y + 5.12 }, () => {
    backWall(tools, width - 2.4, house)
    m.with({ house }, () => {
      for (const [i, at] of [1.4, 3.6, 5.8].entries())
        m.at({ x: at, z: 0.05 }, () => boarded(tools, 0, 1.3, i * 5 + 2))
      bendTubes(tools, "Diner", [9, 1.86, 0.22], [3, 1], 0xff4a3c, {
        ...{ channel: "steady", glow: 2.4, house, back: 0x2a1414 },
      })
      m.with({ glow: 2.2, house }, () =>
        m.rod(
          [
            [7.9, 1.26, 0.22],
            [10.3, 1.3, 0.22],
          ],
          ...([0.026, 0xff4a3c, 5] as const),
        ),
      )
      shine([9, 1.6, 0.9], 0xff4a3c, 0.95, 4)
    })
  })
  // On the counter: nothing that they could use, as all of that is on the shelf
  m.at({ x: x + 3, z: y + 7.45 }, () => {
    lantern(tools, [0.7, 1.02, 0])
    lantern(tools, [6.1, 1.02, 0.1])
    lantern(tools, [9.4, 1.02, -0.1], 1.5)
    m.box([1.7, 1.02, 0], [0.7, 0.09, 0.5], 0x8a7660, { soft: 0.03 })
    m.box([5.4, 1.02, 0], [0.36, 0.3, 0.26], 0x7a6248, { soft: 0.07 })
  })
  // By the door, between the beds, and what lies about them
  lantern(tools, [x + 10.6, 0, y + 12.4], 1.6)
  m.at({ x: x + 15.4, z: y + 11.6 }, () => {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [0.5, 0.34, 0.44], BOARD, { soft: 0.02 }),
    )
    lantern(tools, [0, 0.34, 0], 1.7)
    mug(tools, [0.16, 0.34, 0.12])
  })
  for (const [px, pz, color] of [
    [7.3, 11.7, 0x5f6a4c],
    [7.3, 12.3, 0x7a5a3c],
  ] as const)
    m.box([x + px, 0, y + pz], [0.55, 0.36, 0.5], color, { soft: 0.05 })
  // Washing, which never gets dry
  const [from, to, z] = [x + 0.4, x + 3.6, y + 10.6]
  const sag = (share: number) => 1.9 - 0.3 * Math.sin(share * Math.PI)
  m.post([from, 0, z], 0.05, 1.95, BOARD)
  m.rod(
    [0, 0.25, 0.5, 0.75, 1].map((share): Vec => [
      from + (to - from) * share,
      sag(share),
      z,
    ]),
    ...([0.014, 0x8a8074, 4] as const),
  )
  for (const [i, share] of [0.2, 0.42, 0.64, 0.84].entries()) {
    const at = from + (to - from) * share
    const color = pick([0x3f4450, 0x5a4a48, 0x4a5048, 0x6a645c], i + 3)
    m.box([at, sag(share) - 0.62, z], [0.42, 0.62, 0.035], color, {
      soft: 0.015,
    })
  }
}
