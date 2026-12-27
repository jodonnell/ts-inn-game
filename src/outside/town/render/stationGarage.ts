import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, pick, type Tools } from "./building"
import { car } from "./cars"
import type { Mason, Vec } from "./mason"
import { tyre } from "./tyre"
import type { Make } from "./streetThings"

/*
 * The garage of the station: a car that was never let down again, and round it all that one
 * needs for one, each thing where he who worked here would find it in the dark.
 */

const both = (en: string, es: string) => ({ en, es })
const [IRON, STEEL, SOOT, OIL] = [0x4a4e58, 0x8d95a5, 0x17171c, 0x14131a]
const [YELLOW, RED, RUST] = [0xc8952c, 0xa83830, 0x7a4022]

/** Two posts with arms, and what is under a car that is up there */
export const carLift: Make = (tools, w, d, seed) => {
  const { m } = tools
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.08)
    m.box([x, 0, 0], [0.32, 0.03, 0.6], IRON, { soft: 0.006 })
    for (const z of [-0.23, 0.23])
      m.post([x, 0.03, z], 0.026, 0.03, STEEL, { sides: 6 })
    m.with({ gloss: 0.5 }, () => {
      m.box([x, 0.03, 0], [0.18, 2.1, 0.3], YELLOW, { soft: 0.015 })
      m.box([x, 2.13, 0], [0.22, 0.05, 0.34], IRON, { soft: 0.01 })
      // The rail that its arms ride on, bright with grease
      m.box([x - side * 0.095, 0.1, 0], [0.02, 1.95, 0.12], 0x6c747e, {
        soft: 0,
      })
    })
    // Stripes as high as one's knees
    for (let i = 0; i < 4; i += 1)
      m.box([x, 0.1 + i * 0.16, 0], [0.184, 0.075, 0.304], SOOT, { soft: 0 })
    m.box([x - side * 0.14, 0.86, 0], [0.14, 0.24, 0.36], IRON, { soft: 0.015 })
    m.with({ gloss: 0.6 }, () => {
      for (const z of [-1, 1]) {
        m.rod(
          [
            [x - side * 0.16, 0.95, z * 0.1],
            [x - side * 0.5, 0.95, z * d * 0.2],
          ],
          ...([0.05, 0x777f8a, 5] as const),
        )
        m.post([x - side * 0.5, 0.95, z * d * 0.2], 0.07, 0.08, SOOT, {
          sides: 8,
        })
      }
      // Its hose, along the post
      m.rod(
        [
          [x + side * 0.06, 0.1, 0.17],
          [x + side * 0.08, 0.9, 0.18],
          [x + side * 0.05, 1.6, 0.17],
        ],
        ...([0.014, SOOT, 5] as const),
      )
    })
  }
  // What lets it down, if there were power: two buttons in a box
  m.at({ x: w / 2 - 0.08, y: 1.18, z: 0.16 }, () => {
    m.box([0, 0, 0], [0.13, 0.2, 0.05], 0x59626c, { soft: 0.01 })
    m.ball([0, 0.14, 0.028], [0.026, 0.026, 0.016], 0x44785a, 7, 4)
    m.ball([0, 0.06, 0.028], [0.026, 0.026, 0.016], RED, 7, 4)
  })
  // As high as somebody left it
  m.at({ y: 0.96 }, () => car(tools, w * 0.84, d * 0.9, seed))
  // A pan with what has dripped, and a board on wheels to lie on
  m.with({ gloss: 0.9 }, () =>
    m.lathe(
      [0.1, 0, 0.5],
      [
        [0.26, 0],
        [0.3, 0.07],
        [0.27, 0.07],
        [0, 0.045],
      ],
      (row) => (row === 2 ? OIL : 0x6a717a),
      14,
    ),
  )
  m.at({ x: -0.1, z: 1.45, turn: 0.18 }, () => {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0.06, 0], [0.5, 0.03, 1], 0x74543a, { soft: 0.01 }),
    )
    m.box([0, 0.09, -0.36], [0.4, 0.05, 0.2], 0x6e2c2a, { soft: 0.02 })
    for (const x of [-0.2, 0.2])
      for (const z of [-0.4, 0.4])
        m.ball([x, 0.03, z], [0.03, 0.03, 0.03], SOOT, 6, 4)
  })
}

/** A handle, and what is at its end */
const spanner = (
  m: Mason,
  at: Vec,
  long: number,
  turn: number,
  color = STEEL,
) =>
  m.at({ x: at[0], y: at[1], z: at[2], turn }, () =>
    m.with({ gloss: 1 }, () => {
      m.box([0, 0, 0], [long, 0.012, 0.022], color, { soft: 0 })
      for (const side of [-1, 1])
        m.post([(side * long) / 2, 0, 0], 0.026, 0.014, color, { sides: 7 })
    }),
  )

export const bench: Make = ({ m, shine }: Tools, w, d, seed) => {
  const y = 0.86
  m.with({ layer: "planks" }, () => {
    for (let i = 0; i < 4; i += 1)
      m.box(
        [0, y - 0.07, (i / 4 - 0.375) * d],
        [w, 0.07, d / 4 - 0.008],
        ...([
          mixed(0x7a5636, 0x4c3828, mess(seed + i)),
          { soft: 0.006 },
        ] as const),
      )
    for (const x of [-w / 2 + 0.08, 0.1, w / 2 - 0.08])
      for (const z of [-d / 2 + 0.08, d / 2 - 0.08])
        m.box([x, 0, z], [0.11, y - 0.06, 0.11], 0x5a4030, { soft: 0.01 })
    m.box([0, 0.2, 0], [w - 0.1, 0.04, d - 0.14], 0x5a4030, { soft: 0.006 })
  })
  // Black where work was done
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (const [x, wide] of [
      [-0.5, 0.6],
      [0.8, 0.5],
    ])
      m.patch(
        [
          [x - wide, y + 0.003, d * 0.42],
          [x + wide, y + 0.003, d * 0.42],
          [x + wide, y + 0.003, -d * 0.42],
          [x - wide, y + 0.003, -d * 0.42],
        ],
        ...([0x241c18, undefined, undefined, [0.4, 0.9, 0.5, 0.8]] as const),
      )
  })
  // Under it: cans, a jack and a box of rags
  for (let i = 0; i < 5; i += 1)
    m.box(
      [-w / 2 + 0.34 + i * 0.24, 0.24, (mess(seed + i) - 0.5) * 0.24],
      [0.17, 0.26, 0.11],
      ...([
        pick([RED, 0x2f6488, YELLOW, 0x56684a], seed + i),
        { soft: 0.012 },
      ] as const),
    )
  m.box([w * 0.24, 0.24, 0], [0.5, 0.2, 0.4], 0x8a6c48, { soft: 0.01 })
  for (let i = 0; i < 4; i += 1)
    m.ball(
      [w * 0.24 + (mess(i) - 0.5) * 0.3, 0.44, (mess(i + 3) - 0.5) * 0.2],
      [0.11, 0.05, 0.09],
      ...([pick([0x9a4a40, 0xa09884, 0x4c6478], i), 7, 4] as const),
    )
  // A vice at its southern end
  m.at({ x: w * 0.42, y, z: d * 0.14 }, () =>
    m.with({ gloss: 0.6 }, () => {
      m.post([0, 0, 0], 0.09, 0.05, 0x3c5c70, { sides: 9 })
      m.box([0, 0.05, 0], [0.14, 0.1, 0.3], 0x3c5c70, { soft: 0.015 })
      for (const z of [-0.05, 0.12])
        m.box([0, 0.14, z], [0.2, 0.07, 0.05], 0x8d95a5, { soft: 0.006 })
      m.rod(
        [
          [0, 0.1, 0.15],
          [0, 0.1, 0.26],
        ],
        ...([0.018, STEEL, 6] as const),
      )
      m.rod(
        [
          [-0.1, 0.1, 0.25],
          [0.1, 0.1, 0.25],
        ],
        ...([0.008, STEEL, 5] as const),
      )
    }),
  )
  // A box of tools with its lid up, in three trays
  m.at({ x: w * 0.2, y, z: -0.06, turn: 0.08 }, () => {
    m.with({ gloss: 0.6 }, () => {
      m.box([0, 0, 0], [0.5, 0.14, 0.24], RED, { soft: 0.01, top: 0x2a1614 })
      m.box([0, 0.14, -0.125], [0.5, 0.16, 0.02], RED, { soft: 0.006 })
      m.box([0, 0.16, 0.12], [0.46, 0.03, 0.12], mixed(RED, 0, 0.25), {
        soft: 0.004,
      })
    })
    for (let i = 0; i < 6; i += 1)
      spanner(m, [-0.18 + i * 0.07, 0.145, -0.01], 0.17, 1 + mess(i) * 0.2)
  })
  // An engine's head in parts, and the rag it lies on
  m.at({ x: -w * 0.13, y, z: 0.02, turn: -0.06 }, () => {
    m.box([0, 0, 0], [0.62, 0.008, 0.46], 0x7a4a44, { soft: 0 })
    m.with({ gloss: 0.5 }, () => {
      m.box([0, 0.008, -0.06], [0.46, 0.12, 0.17], IRON, { soft: 0.012 })
      for (let i = 0; i < 4; i += 1) {
        m.post([-0.165 + i * 0.11, 0.128, -0.06], 0.036, 0.004, OIL, {
          sides: 9,
        })
        m.lathe(
          [-0.2 + i * 0.13, 0.01, 0.13],
          [
            [0.034, 0],
            [0.034, 0.06],
            [0, 0.062],
          ],
          ...([i === 2 ? 0x54463c : 0xa0a6ae, 8] as const),
        )
      }
    })
  })
  // Jars of screws, a tin of grease, a mug, and spanners by size
  for (let i = 0; i < 4; i += 1)
    m.with({ gloss: 0.9 }, () =>
      m.lathe(
        [-w * 0.44 + i * 0.13, y, -d * 0.32],
        [
          [0.045, 0],
          [0.047, 0.09],
          [0.05, 0.095],
          [0.05, 0.12],
          [0, 0.12],
        ],
        (row) =>
          row === 0 ? [0x7c7466, 0x8c6a3c, 0x6c747e, 0x5c5248][i] : IRON,
        8,
      ),
    )
  for (let i = 0; i < 5; i += 1)
    spanner(
      m,
      [-w * 0.42 + i * 0.075, y + 0.002, d * 0.16],
      0.15 + i * 0.025,
      1.05,
    )
  m.lathe(
    [w * 0.33, y, -d * 0.3],
    [
      [0.036, 0],
      [0.04, 0.09],
      [0.03, 0.088],
      [0, 0.06],
    ],
    (row) => (row === 2 ? 0x1c120e : 0x9aa894),
    9,
  )
  // A wireless that is still on, with nobody on it
  m.at({ x: w * 0.06, y, z: -d * 0.3 }, () => {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0], [0.3, 0.19, 0.13], 0x6e4630, { soft: 0.025 }),
    )
    m.box([-0.05, 0.03, 0.066], [0.15, 0.13, 0.004], 0xa08c60, { soft: 0 })
    m.with({ glow: 1.2 }, () =>
      m.box([0.09, 0.1, 0.066], [0.07, 0.03, 0.006], 0xffb860, { soft: 0 }),
    )
    m.rod(
      [
        [0.12, 0.19, 0],
        [0.24, 0.46, -0.03],
      ],
      ...([0.005, STEEL, 3] as const),
    )
  })
  // The lamp over it hangs from its own arm.
  m.with({ gloss: 0.6 }, () => {
    m.rod(
      [
        [-w * 0.3, y, -d * 0.42],
        [-w * 0.3, y + 0.62, -d * 0.36],
        [-w * 0.2, y + 0.7, -d * 0.06],
      ],
      ...([0.014, IRON, 5] as const),
    )
    m.at({ x: -w * 0.2, y: y + 0.6, z: 0 }, () =>
      m.lathe(
        [0, 0, 0],
        [
          [0.17, 0],
          [0.07, 0.12],
          [0, 0.14],
        ],
        ...([0x3c5c4c, 11] as const),
      ),
    )
  })
  m.with({ glow: 1.6 }, () =>
    m.ball([-w * 0.2, y + 0.59, 0], [0.06, 0.04, 0.06], 0xffe2b0, 8, 4),
  )
  shine([-w * 0.2, 1.4, 0.2], 0xffd8a0, 1.35, 4)
}

/** Steel, for two men, of whom one has left his coat */
export const locker: Make = ({ m }: Tools, w, d, seed) => {
  const high = 1.68
  const color = 0x4c6068
  m.with({ gloss: 0.4 }, () => {
    m.box([0, 0.06, 0], [w, high, d], color, { soft: 0.02 })
    for (const side of [-1, 1])
      for (const x of [-1, 1]) {
        const z = side * (d / 2 + 0.004)
        m.box(
          [(x * w) / 4, 0.12, z],
          [w / 2 - 0.05, high - 0.12, 0.014],
          0x586e76,
          {
            soft: 0.004,
          },
        )
        for (let i = 0; i < 4; i += 1)
          m.box(
            [(x * w) / 4, 1.38 + i * 0.05, z + side * 0.008],
            [w * 0.26, 0.018, 0.004],
            ...([SOOT, { soft: 0 }] as const),
          )
      }
  })
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06])
    for (const z of [-d / 2 + 0.06, d / 2 - 0.06])
      m.box([x, 0, z], [0.06, 0.07, 0.06], SOOT, { soft: 0 })
  // On the end that one sees: a coat on a hook, with a stripe that shines
  m.at({ x: w / 2 + 0.03, z: 0, turn: 1 }, () => {
    m.lathe(
      [0, 0.72, 0],
      [
        [0.17, 0],
        [0.15, 0.3],
        [0.13, 0.56],
        [0.04, 0.68],
      ],
      (row) => (row === 1 ? 0x46526c : 0x3a4458),
      9,
    )
    m.box([0, 0.98, 0.145], [0.2, 0.04, 0.02], 0xb8b49c, { soft: 0 })
    m.ball([0, 1.44, 0.02], [0.03, 0.03, 0.03], STEEL, 6, 4)
  })
  // On top: a case, a helmet to weld with, and a flask
  const y = high + 0.06
  m.at({ x: -w * 0.2, y, turn: 0.12 }, () => {
    m.box([0, 0, 0], [0.5, 0.16, 0.38], 0x5e4634, { soft: 0.02 })
    for (const x of [-0.14, 0.14])
      m.box([x, 0, 0], [0.035, 0.164, 0.384], 0x35281f, { soft: 0 })
  })
  m.ball([w * 0.26, y + 0.12, 0], [0.13, 0.14, 0.15], 0x2c2e36, 10, 6)
  m.with({ gloss: 1 }, () =>
    m.box([w * 0.26 + 0.1, y + 0.1, 0], [0.05, 0.06, 0.14], 0x3a5a50, {
      soft: 0.006,
    }),
  )
  for (let i = 0; i < 3; i += 1)
    m.with({ layer: "worn", gloss: 0 }, () => {
      const x = (mess(seed + i) - 0.5) * w * 0.8
      const z = -d / 2 - 0.02
      m.patch(
        [
          [x + 0.08, 0.1, z],
          [x - 0.08, 0.1, z],
          [x - 0.08, 0.7, z],
          [x + 0.08, 0.7, z],
        ],
        ...([RUST, undefined, undefined, [0.3, 0.3, 0.95, 0.95]] as const),
      )
    })
}

/** New ones, still with paper on them, in a stack, and one that somebody has begun to mend */
export const newTyres: Make = ({ m }: Tools, w, _d, seed) => {
  const r = w * 0.36
  for (let i = 0; i < 4; i += 1) {
    const [x, z] = [
      -w * 0.1 + (mess(seed + i) - 0.5) * 0.06,
      -w * 0.1 + (mess(seed + i + 4) - 0.5) * 0.06,
    ]
    tyre(m, [x, i * 0.172, z], r, seed + i)
    m.at({ x, y: i * 0.172 + 0.05, z, turn: 0.4 + mess(seed + i) }, () =>
      m.box(
        [0, 0, r + 0.002],
        [0.12, 0.085, 0.006],
        i % 2 ? 0xc8a848 : 0xc4bca4,
        {
          soft: 0,
        },
      ),
    )
  }
  // A tin with patches in it, on top, and an iron beside it
  m.at({ x: -w * 0.1, y: 0.7, z: -w * 0.1 }, () => {
    m.with({ gloss: 0.4 }, () => {
      m.post([0.12, 0, 0.16], 0.06, 0.05, RED, { sides: 9 })
      m.rod(
        [
          [-0.26, 0.015, 0.1],
          [0, 0.02, 0.3],
        ],
        ...([0.013, STEEL, 5] as const),
      )
    })
  })
  tyre(m, [w * 0.24, 0, w * 0.26], r * 0.66, seed + 9)
}

/** Oil by the drum: one with a pump on it, one that leaks */
export const oilDrums: Make = ({ m }: Tools, w, d, seed) => {
  const r = Math.min(w, d) * 0.25
  const drum = (x: number, z: number, color: number, own: number) =>
    m.with({ gloss: 0.55 }, () => {
      const rows: (readonly [number, number])[] = [[r, 0]]
      for (const y of [0.27, 0.54])
        rows.push([r, y - 0.03], [r * 1.05, y], [r, y + 0.03])
      rows.push([r, 0.8], [r * 1.04, 0.82], [r * 0.94, 0.83], [0, 0.81])
      m.lathe(
        [x, 0, z],
        rows,
        (row, side) =>
          mixed(
            row > 3 && row < 6 ? mixed(color, 0xd0c8b0, 0.75) : color,
            row > 8 ? SOOT : RUST,
            mess(own + row * 3 + side) > 0.8 ? 0.55 : 0.12,
          ),
        14,
      )
      m.post([x + r * 0.5, 0.82, z], 0.035, 0.03, STEEL, { sides: 7 })
    })
  drum(-w * 0.23, -d * 0.23, 0x2f5a7c, seed)
  drum(w * 0.25, -d * 0.2, 0x8a332c, seed + 5)
  drum(-w * 0.12, d * 0.25, 0x5c6a48, seed + 9)
  // Its pump, with a crank and a hose into a can
  m.with({ gloss: 0.8 }, () => {
    const [x, z] = [w * 0.25, -d * 0.2]
    m.post([x, 0.82, z], 0.03, 0.34, IRON, { sides: 7 })
    m.ball([x, 1.18, z], [0.075, 0.075, 0.05], 0xa8392f, 9, 6)
    m.rod(
      [
        [x, 1.18, z + 0.05],
        [x + 0.13, 1.25, z + 0.06],
      ],
      ...([0.012, STEEL, 5] as const),
    )
    m.rod(
      [
        [x + 0.06, 1.15, z],
        [x + 0.2, 1.02, z + 0.16],
        [x + 0.16, 0.5, z + 0.36],
        [w * 0.3, 0.24, d * 0.3],
      ],
      ...([0.018, SOOT, 5] as const),
    )
    m.lathe(
      [w * 0.3, 0, d * 0.3],
      [
        [0.1, 0],
        [0.1, 0.18],
        [0.05, 0.25],
        [0, 0.25],
      ],
      ...([0x8d95a5, 9] as const),
    )
  })
}

/** What is there, by what it is on the map */
export const IN_GARAGE = {
  ...{ lift: carLift, workbench: bench, wardrobe: locker },
  ...{ tyres: newTyres, barrels: oilDrums },
} as const

/** Tools on a board, each before its own outline. Of some there is only the outline. */
const toolWall = (m: Mason, [x, y]: readonly [number, number]) =>
  m.at({ x, y }, () => {
    m.with({ layer: "planks" }, () =>
      m.box([0, 0, 0.015], [2.5, 1.12, 0.03], 0x8c7a5c, { soft: 0.006 }),
    )
    const each = (
      at: number,
      up: number,
      isThere: boolean,
      draw: (color: number, z: number, gloss: number) => void,
    ) =>
      m.at({ x: at, y: up }, () => {
        draw(0x3c3228, 0.032, 0)
        if (isThere) m.with({ gloss: 0.9 }, () => draw(STEEL, 0.05, 1))
      })
    // Spanners, from small to large
    for (let i = 0; i < 9; i += 1)
      each(-1.08 + i * 0.12, 0.98, i !== 4 && i !== 7, (color, z, thick) => {
        const long = 0.18 + i * 0.03
        const wide = 0.018 + i * 0.002 + (1 - thick) * 0.012
        m.box([0, -long, z], [wide, long, 0.012], color, { soft: 0 })
        for (const y of [0, -long])
          m.ball([0, y, z], [wide * 1.5, wide * 1.5, 0.009], color, 7, 3)
      })
    // Hammers
    for (let i = 0; i < 3; i += 1)
      each(0.18 + i * 0.24, 0.94, i !== 1, (color, z, thick) => {
        const more = (1 - thick) * 0.014
        m.box(
          [0, -0.36, z],
          [0.026 + more, 0.34, 0.016],
          ...([thick ? 0x8a6238 : color, { soft: 0 }] as const),
        )
        m.box([0, -0.05, z], [0.15 + more, 0.05 + more, 0.03], color, {
          soft: 0.004,
        })
      })
    // A saw
    each(1.0, 0.7, true, (color, z, thick) => {
      m.flap([-0.24, 0, z], [0.14, -0.05, z], [0.14, 0.09, z], color)
      m.box([0.18, -0.06, z], [0.09, 0.16, 0.016], thick ? 0x7a4a2c : color, {
        soft: 0.004,
      })
    })
    // Screwdrivers in a row, with handles of all colours
    for (let i = 0; i < 8; i += 1)
      each(-1.08 + i * 0.1, 0.36, mess(i + 2) > 0.3, (color, z, thick) => {
        m.box([0, -0.2, z], [0.012, 0.14, 0.01], color, { soft: 0 })
        m.box(
          [0, -0.07, z],
          [0.032, 0.11, 0.024],
          ...([
            thick ? [RED, YELLOW, 0x2f6488, 0x44785a][i % 4] : color,
            { soft: 0.004 },
          ] as const),
        )
      })
    // Pliers
    for (let i = 0; i < 4; i += 1)
      each(-0.16 + i * 0.17, 0.34, i !== 2, (color, z, thick) => {
        for (const side of [-1, 1])
          m.rod(
            [
              [side * 0.045, -0.2, z],
              [side * 0.02, -0.06, z],
              [-side * 0.014, 0.02, z],
            ],
            ...([0.011, thick ? RED : color, 4] as const),
          )
      })
    // Something with a hook that is not for cars
    each(0.95, 0.42, false, (color, z) => {
      m.box([0, -0.34, z], [0.05, 0.4, 0.006], color, { soft: 0 })
      m.ball([0.05, 0.08, z], [0.1, 0.06, 0.004], color, 9, 3)
    })
  })

/** On an arm over the tools, for one to see what one takes: it burns on when the old lamp goes out. */
const workLamp = ({ m, shine }: Tools, [x, y]: readonly [number, number]) => {
  const out = 0.62
  m.with({ gloss: 0.5 }, () => {
    m.box([x, y - 0.1, 0.02], [0.12, 0.2, 0.04], IRON, { soft: 0.012 })
    m.rod(
      [
        [x, y, 0.03],
        [x, y + 0.16, out * 0.5],
        [x, y + 0.04, out],
      ],
      ...([0.02, IRON, 5] as const),
    )
    m.lathe(
      [x, y - 0.14, out],
      [
        [0.24, 0],
        [0.09, 0.15],
        [0.04, 0.2],
        [0, 0.2],
      ],
      ...([0x3c5c4c, 12] as const),
    )
  })
  m.with({ glow: 1.8 }, () =>
    m.ball([x, y - 0.13, out], [0.09, 0.05, 0.09], 0xffe2b0, 8, 4),
  )
  shine([x, 1.9, out], 0xffd8a0, 1.3, 4.4)
}

const garageWall = (tools: Tools, far: number) => {
  const { m, sign } = tools
  m.with({ house: far }, () => {
    toolWall(m, [12.1, 1.06])
    workLamp(tools, [11.5, 2.56])
    // Belts and hoses on nails, over the drums
    for (let i = 0; i < 5; i += 1) {
      const [x, y] = [9.5 + i * 0.2, 2.2]
      const [wide, long] = [0.06 + mess(i) * 0.03, 0.34 + mess(i + 3) * 0.3]
      const loop = Array.from({ length: 11 }, (_, k): Vec => {
        const way = (k / 10) * Math.PI * 2
        return [
          x + Math.sin(way) * wide,
          y - long / 2 + (Math.cos(way) * long) / 2,
          0.03,
        ]
      })
      m.rod(loop, 0.014, i % 2 ? 0x26262c : 0x38302c, 4)
      m.ball([x, y, 0.03], [0.014, 0.014, 0.03], STEEL, 5, 3)
    }
    // A shelf over the tools, with cans on it
    m.with({ layer: "planks" }, () =>
      m.box([12.1, 2.28, 0.12], [2.5, 0.035, 0.24], 0x6a4c36, { soft: 0.006 }),
    )
    for (let i = 0; i < 12; i += 1)
      if (mess(i + 11) > 0.28)
        m.with({ gloss: 0.5 }, () =>
          m.box(
            [11 + i * 0.2, 2.315, 0.12],
            [0.13, 0.16 + mess(i) * 0.08, 0.1],
            ...([
              pick([RED, YELLOW, 0x2f6488, 0x8a8c88, 0x44785a], i + 3),
              { soft: 0.01 },
            ] as const),
          ),
        )
    // Fumes and grease
    m.with({ layer: "worn", gloss: 0 }, () => {
      for (const [x, wide] of [
        [10.2, 0.8],
        [13.5, 0.5],
        [17, 0.6],
      ])
        m.patch(
          [
            [x - wide, 1, 0.008],
            [x + wide, 1, 0.008],
            [x + wide * 0.7, 2.6, 0.008],
            [x - wide * 0.7, 2.6, 0.008],
          ],
          ...([
            0x4c463c,
            undefined,
            undefined,
            [0.6, 0.6, 0.98, 0.98],
          ] as const),
        )
    })
    // A first aid box that has been needed
    m.box([17.2, 1.4, 0.06], [0.34, 0.3, 0.12], 0xb8b8ac, { soft: 0.012 })
    m.box([17.2, 1.46, 0.122], [0.05, 0.17, 0.004], RED, { soft: 0 })
    m.box([17.2, 1.52, 0.122], [0.17, 0.05, 0.004], RED, { soft: 0 })
  })
  sign(
    {
      ...{ text: both("9 DAYS WITHOUT|AN ACCIDENT", "9 DÍAS SIN|ACCIDENTES") },
      ...{ ink: "#2c2a28", board: "#c8b070", font: "plain", glow: 0.12 },
    },
    ...([[10.15, 2.42, 0.03], [1.1, 0.34], { house: far }] as const),
  )
}

const garageFloor = (m: Mason) => {
  const y = 0.016
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (const [x, z, wide, deep, color] of [
      [13, 3.4, 1, 1.2, 0x786d60],
      [13.3, 6.2, 0.7, 0.6, 0x7c7164],
      [10.6, 1.5, 0.8, 0.5, 0x786d60],
      [15.6, 3.6, 0.8, 1.2, 0x80766a],
      [11.4, 6.6, 0.9, 0.7, 0x7a6a58],
    ])
      m.patch(
        [
          [x - wide, y, z + deep],
          [x + wide, y, z + deep],
          [x + wide, y, z - deep],
          [x - wide, y, z - deep],
        ],
        ...([color, undefined, undefined, [0.8, 0.45, 0.8, 0.5]] as const),
      )
  })
  // Where cars have come in for thirty years
  m.with({ layer: "worn", gloss: 0 }, () => {
    for (const x of [12.2, 13.8])
      m.patch(
        [
          [x - 0.14, y + 0.002, 8],
          [x + 0.14, y + 0.002, 8],
          [x + 0.14, y + 0.002, 4.6],
          [x - 0.14, y + 0.002, 4.6],
        ],
        ...([0x665c52, undefined, undefined, [0.35, 0.35, 0.9, 0.9]] as const),
      )
  })
  // A drain across it, a lead, and what was dropped
  m.lying([13, y + 0.003, 7], [3.2, 0.2], 0x24262c)
  for (let i = 0; i < 20; i += 1)
    m.lying([11.5 + i * 0.158, y + 0.006, 7], [0.06, 0.17], 0x5c636c)
  m.rod(
    [
      [16.9, 0.02, 2.2],
      [15.9, 0.02, 2.9],
      [15.3, 0.02, 4.4],
      [14.5, 0.02, 4.9],
      [13.7, 0.02, 4.4],
    ],
    ...([0.014, 0xa05a24, 4] as const),
  )
  spanner(m, [14.9, 0.018, 5.6], 0.26, 0.6)
  spanner(m, [15.2, 0.018, 5.35], 0.2, 1.4)
  for (let i = 0; i < 7; i += 1)
    m.with({ gloss: 0.9 }, () =>
      m.post(
        [14.5 + mess(i) * 0.9, 0.012, 6 + mess(i + 4) * 0.6],
        ...([0.016, 0.014, i % 2 ? STEEL : PAINT.brass, { sides: 6 }] as const),
      ),
    )
  m.at({ x: 11.4, y: 0.012, z: 5.4, turn: 0.4 }, () => {
    m.flap([-0.16, 0, 0.1], [0.14, 0.012, 0.13], [0.05, 0.02, -0.14], 0x9a4a40)
    m.flap([-0.16, 0, 0.1], [0.05, 0.02, -0.14], [-0.14, 0.01, -0.1], 0x7c3a34)
  })
}

const THICK = 0.262

/** All that is on the wall and on the floor of the garage. `far` is the part of its far walls. */
export const dressGarage = (tools: Tools, station: Piece, far: number) => {
  const { x, y: z } = station
  tools.m.at({ x, z: z + THICK }, () => garageWall(tools, far))
  tools.m.at({ x, z }, () => garageFloor(tools.m))
}
