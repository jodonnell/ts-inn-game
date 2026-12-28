import { mess, PAINT, type Tools } from "./building"
import { CHROME, lamp, pane, skyAcross, wheels } from "./carParts"
import { hull } from "./hull"
import type { Mason, Vec } from "./mason"
import { weeds } from "./scrapyard"
import type { Make } from "./streetThings"

/*
 * The ambulance that got stuck beyond the diner: white, with a red band, its back doors open to
 * the path. That is its front here, to the south, and its nose is in the bushes.
 */

const [WHITE, RED, MUD] = [0xe9e6dc, 0xb8322e, 0x54412e]
const [INSIDE, SHEET, GLASS] = [0x9fb0ae, 0xd8d4c8, 0x1d2740]

/** A cross on a side, that looks to the south. */
const cross = (m: Mason, [x, y, z]: Vec, size: number) => {
  m.box([x, y - size / 2, z], [size * 0.32, size, 0.014], RED, { soft: 0 })
  m.box([x, y - size * 0.16, z], [size, size * 0.32, 0.016], RED, { soft: 0 })
}

/** What the road has thrown up at it, along one side */
const splashed = (m: Mason, long: number, high: number) =>
  m.with({ layer: "worn", gloss: 0 }, () =>
    m.patch(
      [
        [-long / 2, 0.22, 0.012],
        [long / 2, 0.22, 0.012],
        [long / 2, high, 0.012],
        [-long / 2, high, 0.012],
      ],
      ...([MUD, undefined, undefined, [0.2, 0.2, 0.95, 0.95]] as const),
    ),
  )

/** What is in it: a bench, shelves with boxes, and the light that nobody has put out */
const inside = ({ m, shine }: Tools, wide: number, end: number) => {
  m.box([0, 0.42, end * 0.35], [wide * 0.8, 0.04, end * 1.1], INSIDE)
  m.box([-wide * 0.3, 0.46, end * 0.4], [wide * 0.2, 0.3, end * 0.9], 0x9a4a40)
  m.box([wide * 0.32, 1, end * 0.4], [wide * 0.14, 0.04, end * 0.9], WHITE)
  m.box([wide * 0.31, 1.04, end * 0.66], [0.2, 0.18, 0.26], WHITE)
  m.at({ x: wide * 0.31, z: end * 0.8 }, () => cross(m, [0, 1.13, 0.01], 0.12))
  m.with({ glow: 1.6, channel: "dying" }, () =>
    m.box([0, 1.88, end * 0.5], [0.5, 0.04, 0.16], 0xfff0cc, { soft: 0 }),
  )
  shine([0, 1.3, end + 0.5], 0xffe2ac, 1.1, 4.4, { channel: "dying" })
}

export const ambulance: Make = (tools, w, d, seed) => {
  const { m, shine } = tools
  const [wide, long] = [Math.min(w, d), Math.max(w, d)]
  const [half, end] = [wide / 2, long / 2]
  // Its box goes from behind the cabin to the back, and the cabin to the north.
  const [front, high] = [-end * 0.3, 2]
  const deep = end - front
  const middle = (front + end) / 2
  m.with({ gloss: 0.6 }, () => {
    // Four sides rather than one block, for one to see into it
    m.box([0, high - 0.06, middle], [wide, 0.08, deep], WHITE, { soft: 0.04 })
    m.box([0, 0.3, middle], [wide, 0.12, deep], 0x6a6c70, { soft: 0.02 })
    m.box([0, 0.4, front + 0.04], [wide, high - 0.45, 0.08], INSIDE)
    for (const side of [-1, 1])
      m.at({ x: side * (half - 0.04), z: middle, turn: side }, () => {
        m.box([0, 0.36, 0], [deep, high - 0.4, 0.07], WHITE, { soft: 0.03 })
        m.box([0, 0.92, 0.038], [deep, 0.2, 0.012], RED, { soft: 0 })
        cross(m, [-0.1, 1.52, 0.045], 0.5)
        m.at({ z: 0.04 }, () => splashed(m, deep, 0.85))
      })
    hull(
      m,
      [
        [-end * 0.985, half * 0.8, 0.92],
        [-end * 0.92, half * 0.9, 1.02],
        [-end * 0.68, half * 0.93, 1.1],
        [-end * 0.42, half * 0.92, 1.78],
        [front, half * 0.92, 1.82],
      ],
      ...([0.3, () => WHITE] as const),
    )
  })
  // Its windscreen, that looks away, and the windows at its sides
  for (const side of [-1, 1] as const) {
    const x = side * half * 0.93
    const [near, far] = [front - 0.06, -end * 0.52]
    const four: readonly [Vec, Vec, Vec, Vec] = [
      [x, 1.12, side > 0 ? near : far],
      [x, 1.12, side > 0 ? far : near],
      [x * 0.97, 1.56, side > 0 ? far + 0.12 : near],
      [x * 0.97, 1.56, side > 0 ? near : far + 0.12],
    ]
    pane(m, four, GLASS, (on) => skyAcross(on, seed + side))
  }
  wheels(m, half, [-end * 0.62, end * 0.52], 0.34, 3)
  inside(tools, wide, end)
  // Both doors, wide open, with half of a cross on each
  for (const side of [-1, 1])
    m.at({ x: side * (half - 0.02), z: end, turn: side * 0.72 }, () => {
      m.with({ gloss: 0.6 }, () =>
        m.box([side * 0.42, 0.4, 0], [0.84, high - 0.48, 0.06], WHITE, {
          soft: 0.02,
        }),
      )
      m.box([side * 0.42, 0.92, 0.034], [0.84, 0.2, 0.012], RED, { soft: 0 })
      m.with({ gloss: 0.9 }, () =>
        m.box([side * 0.42, 1.3, 0.034], [0.5, 0.36, 0.014], GLASS, {
          soft: 0,
        }),
      )
    })
  for (const side of [-1, 1])
    lamp(m, [side * half * 0.8, 0.5, end], 0.07, 0xc23a30)
  m.with({ gloss: 1 }, () =>
    m.box([0, 0.24, end + 0.06], [wide * 0.96, 0.09, 0.1], CHROME, {
      soft: 0.02,
    }),
  )
  // On its roof, of which one still goes, now and then
  for (const side of [-1, 1])
    m.with(side > 0 ? { glow: 2.2, channel: "dying" } : { gloss: 0.8 }, () =>
      m.ball(
        [side * half * 0.55, high + 0.1, front + 0.2],
        ...([[0.13, 0.13, 0.13], RED, 9, 6] as const),
      ),
    )
  shine([half * 0.55, high + 0.2, front + 0.2], 0xff4a38, 0.9, 6, {
    channel: "dying",
  })
  for (const [x, z] of [
    [half, -end * 0.8],
    [half * 0.9, -end * 0.3],
    [-half, end * 0.2],
  ])
    weeds(m, [x, 0, z], 0.36, seed + mess(x + z) * 9)
}

/** On its wheels, with a sheet that somebody has thrown back */
export const stretcher: Make = ({ m }, w, d) => {
  const [long, wide] = [Math.max(w, d), Math.min(w, d)]
  m.at({ turn: w >= d ? 0 : 1 }, () => {
    m.with({ gloss: 0.9 }, () => {
      for (const z of [-1, 1])
        m.rod(
          [
            [-long / 2, 0.5, (z * wide) / 2 - z * 0.05],
            [long / 2, 0.5, (z * wide) / 2 - z * 0.05],
          ],
          ...([0.025, CHROME, 5] as const),
        )
      for (const [x, lean] of [
        [-0.34, 0.24],
        [0.34, -0.24],
      ])
        for (const z of [-0.3, 0.3])
          m.rod(
            [
              [x * long, 0.5, z * wide],
              [(x + lean) * long, 0.07, z * wide],
            ],
            ...([0.02, CHROME, 5] as const),
          )
    })
    for (const x of [-0.1, 0.1])
      for (const z of [-0.3, 0.3])
        m.ball(
          [x * long, 0.06, z * wide],
          ...([[0.06, 0.06, 0.03], PAINT.rubber, 7, 4] as const),
        )
    m.box([0, 0.5, 0], [long * 0.94, 0.1, wide * 0.8], 0x4a5a6a, { soft: 0.03 })
    m.box([-long * 0.34, 0.6, 0], [long * 0.2, 0.09, wide * 0.6], SHEET, {
      soft: 0.04,
    })
    m.box([long * 0.2, 0.59, 0.02], [long * 0.44, 0.05, wide * 0.9], SHEET, {
      soft: 0.02,
    })
    m.with({ channel: "cloth", gloss: 0.1 }, () =>
      m.box([long * 0.24, 0.24, wide * 0.44], [long * 0.34, 0.38, 0.02], SHEET),
    )
  })
}
