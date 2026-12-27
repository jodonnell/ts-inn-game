import { mixed } from "@/src/shared/render/shapes"
import { AMBER, mess, type Tools } from "./building"
import type { Vec } from "./mason"
import type { Make } from "./streetThings"

/*
 * Signs that were made by hand, out of what grows here. They are read by night and from far, so
 * their letters are light on dark and large, and each has a lamp of its own. Their paint hardly
 * shines by itself: letters that glow run together on a real graphics card.
 */

const [BARK, WOOD, INK] = [0x5a4636, 0x7a5434, "#fff0cc"]
const both = (en: string, es: string) => ({ en, es })

/** A lamp in the moss at its foot, that looks up at it, and is in the way of no letter. */
const footlight = (
  { m, shine }: Tools,
  [x, z]: readonly [number, number],
  power: number,
  reach: number,
) => {
  m.with({ gloss: 0.7 }, () => {
    m.post([x, 0, z], 0.03, 0.08, 0x3a3f4c, { sides: 5 })
    m.lathe(
      [x, 0.06, z],
      [
        [0.05, 0],
        [0.12, 0.09],
        [0.1, 0.1],
      ],
      0x4a6a5a,
      9,
    )
  })
  m.with({ glow: 2.2 }, () =>
    m.ball([x, 0.15, z], [0.09, 0.035, 0.09], AMBER, 9, 4),
  )
  shine([x, 0.9, z + 0.1], AMBER, power, reach)
}

/** Three boards that point, each sawn to its own length. */
export const arrowSign: Make = (tools, w) => {
  const { m, sign } = tools
  m.with({ layer: "bark" }, () => {
    m.post([0, 0, 0], 0.1, 2.62, BARK, { sides: 9, top: 0.085 })
    for (let i = 0; i < 5; i += 1)
      m.at({ turn: i * 0.8 }, () =>
        m.ball([0, 0.04, 0.13], [0.11, 0.08, 0.09], 0x77727c, 6, 4),
      )
  })
  const high = 0.44
  for (const [text, y, x, wide, points, paint] of [
    [both("PIE", "TARTA"), 2.04, -0.12, 1.24, -1, "#5a2430"],
    [both("GAS", "GASOLINA"), 1.52, 0.12, 1.3, 1, "#1f3f56"],
    [both("SLEEP", "DORMIR"), 1.0, -0.02, 1.36, -1, "#2c4630"],
  ] as const) {
    const long = wide * (w / 1.4)
    const [l, r] = [x - long / 2, x + long / 2]
    const color = parseInt(paint.slice(1), 16)
    const z = 0.14
    m.with({ layer: "planks" }, () => {
      m.box([x, y, 0.1], [long, high, 0.07], color, {
        soft: 0.015,
        top: mixed(color, 0xc8a070, 0.4),
      })
      // The end that points
      const [at, tip] = points > 0 ? [r, r + 0.2] : [l, l - 0.2]
      const [low, up, end]: [Vec, Vec, Vec] = [
        [at, y, z - 0.004],
        [at, y + high, z - 0.004],
        [tip, y + high / 2, z - 0.004],
      ]
      if (points > 0) m.flap(low, end, up, color)
      else m.flap(end, low, up, color)
      m.patch(
        points > 0
          ? [
              [tip, y + high / 2, z],
              [tip, y + high / 2, 0.07],
              [at, y + high, 0.07],
              [at, y + high, z],
            ]
          : [
              [at, y + high, z],
              [at, y + high, 0.07],
              [tip, y + high / 2, 0.07],
              [tip, y + high / 2, z],
            ],
        mixed(color, 0xc8a070, 0.4),
      )
    })
    sign(
      { text, ink: INK, board: paint, font: "plain", glow: 0.2, round: 0.02 },
      ...([
        [x, y + high / 2, z + 0.006],
        [long * 0.94, high * 0.9],
      ] as const),
    )
    m.with({ gloss: 1 }, () => {
      for (const by of [-0.05, 0.05])
        m.box([by, y + high * 0.46, z + 0.01], [0.03, 0.03, 0.012], 0x9aa2b2, {
          soft: 0,
        })
    })
  }
  footlight(tools, [0.3, 0.5], 1.1, 3.4)
}

/** Carved into a slab of a trunk, by somebody who had the time. */
export const carvedSign: Make = (tools, w) => {
  const { m, sign } = tools
  for (const x of [-w * 0.43, w * 0.43]) {
    m.with({ layer: "bark" }, () =>
      m.post([x, 0, 0], 0.15, 2.3, BARK, { sides: 10, top: 0.12 }),
    )
    for (let i = 0; i < 4; i += 1)
      m.ball(
        [x + (mess(i + x) - 0.5) * 0.4, 0.05, 0.16 + mess(i) * 0.08],
        ...([[0.12, 0.09, 0.09], 0x77727c, 6, 4] as const),
      )
  }
  const [low, high] = [0.56, 1.5]
  m.with({ layer: "planks" }, () => {
    for (let i = 0; i < 3; i += 1)
      m.box(
        [0, low + (i * high) / 3, 0],
        [w * (0.98 - 0.02 * i), high / 3 - 0.015, 0.16],
        mixed(WOOD, 0x4a3020, i * 0.12),
        { soft: 0.03 },
      )
    // Shingles over it
    m.box([0, 2.16, 0], [w * 1.08, 0.08, 0.5], 0x4a382c, { soft: 0.03 })
    const many = 12
    for (let i = 0; i < many; i += 1)
      m.box(
        [(i / (many - 1) - 0.5) * w, 2.2 + mess(i) * 0.02, 0.06],
        [w / many + 0.02, 0.05, 0.42],
        mixed(0x5a4636, 0x3a2c26, mess(i + 4)),
        { soft: 0.012 },
      )
  })
  m.with({ layer: "grass" }, () => {
    m.ball([-w * 0.24, 2.25, 0], [0.55, 0.06, 0.24], 0x5c7a3c, 9, 4)
    m.ball([w * 0.34, 2.25, 0.05], [0.26, 0.05, 0.18], 0x5c7a3c, 8, 4)
  })
  const board = "#3e2616"
  sign(
    {
      text: both("FIR HOLLOW", "FIR HOLLOW"),
      ...{ ink: INK, board, font: "wide", glow: 0.25, round: 0.05 },
    },
    ...([
      [0, low + high - 0.42, 0.1],
      [w * 0.92, 0.7],
    ] as const),
  )
  sign(
    {
      text: both(
        "WELCOMES YOU|TOWNSPEOPLE: 412 - SOME",
        "LE DA LA BIENVENIDA|VECINOS: 412 - ALGUNOS",
      ),
      ...{ ink: "#ffe2a4", board, font: "plain", glow: 0.25, round: 0.05 },
    },
    ...([
      [0, low + 0.36, 0.1],
      [w * 0.92, 0.6],
    ] as const),
  )
  // Two firs, carved beside the name by the same hand
  for (const x of [-w * 0.43, w * 0.43])
    for (let i = 0; i < 3; i += 1)
      m.with({ glow: 0.5 }, () =>
        m.flap(
          [x - 0.1 + i * 0.02, low + high - 0.72 + i * 0.17, 0.165],
          [x + 0.1 - i * 0.02, low + high - 0.72 + i * 0.17, 0.165],
          [x, low + high - 0.46 + i * 0.17, 0.165],
          0x7aa06a,
        ),
      )
  // Lamps for it, which have a timer
  footlight(tools, [-w * 0.24, 0.6], 0.9, 3.4)
  footlight(tools, [w * 0.24, 0.6], 0.9, 3.4)
}
