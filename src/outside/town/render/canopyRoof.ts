import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { HOUSE_LOOKS } from "./looks"
import type { Mason, Vec } from "./mason"
import { blot, puddle } from "./stains"

/*
 * The roof over the pumps, which the camera sees all of: sheets of tin with ribs, rust along
 * their seams, what the wind and the years have left there, and lamps along its edge.
 */

const { floors, rises, roofColor } = HOUSE_LOOKS.canopy
const TOP = floors[0] + 0.02
const RIM = 0.28
const [RUST, NEEDLES, MOSS] = [0x7a4628, 0x7a5c3c, 0x3f5432]
const [BLUE, RED, ENAMEL] = [0x2f5f94, 0xb0302a, 0xc6ccd2]
/** Behind their glass */
const COLD = 0xeaf4ff

type At = (byX: number, byZ: number) => readonly [number, number]

/**
 * A rib of the tin: two slopes, each some pixels wide. A side any steeper would be lit by the lamps
 * below the roof, and an edge any finer would be seen in one pixel and not in the next.
 */
const fold = (m: Mason, [x, y, z]: Vec, long: number, color: number) => {
  const [half, high, n, f] = [0.062, 0.036, z - long / 2, z + long / 2]
  m.patch(
    [
      [x, y + high, f],
      [x + half, y, f],
      [x + half, y, n],
      [x, y + high, n],
    ],
    color,
  )
  m.patch(
    [
      [x - half, y, f],
      [x, y + high, f],
      [x, y + high, n],
      [x - half, y, n],
    ],
    color,
  )
}

const tin = (m: Mason, { x, y: z, width, depth }: Piece) => {
  const [many, rows] = [12, 2]
  const [l, n] = [x + RIM, z + RIM]
  const [w, d] = [(width - 2 * RIM) / many, (depth - 2 * RIM) / rows]
  for (let i = 0; i < many; i += 1)
    for (let row = 0; row < rows; row += 1) {
      const own = i * 3 + row
      const [cx, cz] = [l + (i + 0.5) * w, n + (row + 0.5) * d]
      // Some were put there later, out of whatever was at hand.
      const isOther = mess(own + 6) > 0.84
      const color = isOther
        ? pickTin(own)
        : mixed(roofColor, 0x565c6a, mess(own))
      m.with({ gloss: 0.35 }, () => {
        m.lying([cx, TOP + 0.02 + row * 0.006, cz], [w, d], color)
        for (let rib = 0; rib < 3; rib += 1)
          fold(
            m,
            [cx + (rib - 1) * (w / 3), TOP + 0.018, cz],
            d - 0.03,
            mixed(color, 0x9aa2b0, rib === 0 ? 0.35 : 0.15),
          )
      })
      // Rust, from where they meet and from their nails
      for (let i2 = 0; i2 < 2; i2 += 1)
        if (mess(own * 2 + i2) > 0.3)
          blot(
            m,
            [
              cx + (mess(own + i2) - 0.5) * w * 0.7,
              TOP + 0.062,
              cz + (row ? -1 : 1) * d * (0.32 + mess(own + 9) * 0.1),
            ],
            [0.2 + mess(own + i2 + 3) * 0.4, 0.4 + mess(own + i2 + 5) * 0.6],
            mixed(RUST, 0x4a2c20, mess(own)),
            { seed: own + i2 * 40, whole: 0.35, worn: [0.2, 1] },
          )
    }
}
const pickTin = (seed: number) =>
  mess(seed + 30) > 0.5 ? 0x7c4c3a : mixed(BLUE, 0x3a4454, 0.4)

const left = (m: Mason, at: At, { x, y: z, width, depth }: Piece) => {
  // Rain that doesn't run off any more
  for (const [byX, byZ, wide, deep] of [
    [0.2, 0.76, 1.5, 0.7],
    [0.62, 0.24, 1.1, 0.6],
    [0.93, 0.8, 0.6, 0.9],
  ]) {
    const [cx, cz] = at(byX, byZ)
    blot(m, [cx, TOP + 0.064, cz], [wide * 1.3, deep * 1.35], RUST, {
      ...{ seed: byX * 30, whole: 0.7, worn: [0.1, 1] },
    })
    puddle(m, [cx, TOP + 0.068, cz], [wide, deep], { seed: byX * 30 })
  }
  // Needles and moss, up against its edges
  const [r, f] = [x + width - RIM, z + depth - RIM]
  for (let i = 0; i < 13; i += 1) {
    const isBack = i % 2 === 0
    const by = mess(i + 3)
    const spot: Vec = isBack
      ? [x + RIM + 0.8 + by * (width - 2.4), TOP + 0.066, z + RIM + 0.22]
      : i % 4 === 1
        ? [x + RIM + 0.22, TOP + 0.066, z + 1 + by * (depth - 2)]
        : [r - 1.6 - by * (width - 5), TOP + 0.066, f - 0.16]
    blot(
      m,
      spot,
      isBack || i % 4 === 3
        ? [0.7 + by * 0.6, i % 4 === 3 ? 0.13 : 0.2]
        : [0.2, 0.9],
      i % 3 ? NEEDLES : MOSS,
      { seed: i * 9, whole: 0.45, worn: [0.1, 1], sides: 12 },
    )
  }
  for (let i = 0; i < 150; i += 1) {
    const isBack = i % 3 === 0
    const [px, pz] = at(
      isBack ? mess(i) : mess(i) ** 1.6,
      isBack ? mess(i + 60) ** 2 * 0.3 : mess(i + 60),
    )
    m.lying(
      [px, TOP + 0.072, pz],
      [0.16 + mess(i + 9) * 0.14, 0.026],
      mixed(NEEDLES, 0x4a5a36, mess(i + 20)),
      mess(i + 30) * 4,
    )
  }
  // A branch that a storm has put there
  const [bx, bz] = at(0.78, 0.6)
  const along = (far: number, side = 0): Vec => [
    bx + far * 0.9 + side * 0.35,
    TOP + 0.12,
    bz - far * 0.35 + side * 0.9,
  ]
  m.rod([along(-1), along(0), along(1)], 0.04, PAINT.bark, 5)
  m.with({ layer: "needles", gloss: 0.27 }, () => {
    for (let i = 0; i < 7; i += 1)
      for (const side of [-1, 1]) {
        const far = -0.7 + i * 0.25
        const long = 0.64 - i * 0.05
        const four = [
          along(far),
          along(far + 0.42, side * long),
          along(far + 0.5, side * long * 0.5),
          along(far + 0.28),
        ] as const
        m.patch(
          side > 0 ? four : [four[3], four[2], four[1], four[0]],
          mixed(0x2f5a44, 0x4c7a56, mess(i + side)),
          ...([undefined, undefined, [0, 1, 1, 0]] as const),
        )
      }
  })
  // The box that keeps the tubes humming, its pipe to the edge, and a ball that no child came for
  const [hx, hz] = at(0.42, 0.62)
  m.with({ gloss: 0.4 }, () => {
    m.box([hx, TOP, hz], [1.1, 0.5, 0.8], 0x7c8492, { soft: 0.04 })
    m.box([hx, TOP + 0.5, hz], [1.18, 0.04, 0.88], 0x646c7a, { soft: 0.012 })
    m.rod(
      [
        [hx + 0.3, TOP + 0.12, hz + 0.4],
        [hx + 0.3, TOP + 0.12, f - 0.1],
        [hx + 0.3, TOP + 0.42, f - 0.05],
      ],
      ...([0.035, 0x868e9a, 6] as const),
    )
  })
  for (let i = 0; i < 4; i += 1)
    m.box(
      [hx - 0.1, TOP + 0.1 + i * 0.085, hz + 0.41],
      ...([[0.7, 0.035, 0.02], PAINT.dark, { soft: 0 }] as const),
    )
  m.box([hx + 0.42, TOP + 0.3, hz + 0.405], [0.13, 0.11, 0.01], 0xd9b23c, {
    soft: 0,
  })
  const [gx, gz] = at(0.9, 0.2)
  m.with({ gloss: 0.6 }, () =>
    m.ball([gx, TOP + 0.2, gz], [0.17, 0.17, 0.17], 0xc8463a, 12, 8),
  )
}

/** All of it is of the house's `part`, to go away with the roof. */
export const layOnCanopy = (
  { m }: Pick<Tools, "m">,
  canopy: Piece,
  part: number,
) =>
  m.with({ house: part }, () => {
    const { x, y, width, depth } = canopy
    const at: At = (byX, byZ) => [
      x + 0.7 + byX * (width - 1.4),
      y + 0.7 + byZ * (depth - 1.4),
    ]
    tin(m, canopy)
    left(m, at, canopy)
  })

/** Along one side of it, with what looks out to the front: panels, a stripe, and lamps below. */
const edge = (m: Mason, long: number, seed: number) => {
  const many = Math.round(long / 1.5)
  const wide = long / many
  for (let i = 0; i < many; i += 1) {
    const own = seed + i
    const at = (i + 0.5) * wide
    // Each has faded in its own way, and one hangs by a corner.
    m.with({ gloss: 0.6 }, () => {
      m.box(
        [at, TOP + 0.02, 0.05],
        [wide - 0.03, rises - 0.06, 0.05],
        mixed(ENAMEL, 0x8a929c, mess(own) * 0.6),
        { soft: 0.012 },
      )
      m.box(
        [at, TOP + 0.06, 0.08],
        [wide - 0.03, 0.09, 0.015],
        mixed(RED, 0x6a3a36, mess(own + 3) * 0.6),
        { soft: 0 },
      )
    })
    for (const by of [-0.42, 0.42])
      if (mess(own + by) > 0.45)
        m.with({ layer: "worn", gloss: 0 }, () => {
          const [px, high] = [at + by * wide, 0.2 + mess(own + by * 3) * 0.2]
          m.patch(
            [
              [px - 0.08, TOP + 0.44 - high, 0.09],
              [px + 0.08, TOP + 0.44 - high, 0.09],
              [px + 0.05, TOP + 0.44, 0.09],
              [px - 0.05, TOP + 0.44, 0.09],
            ],
            ...([RUST, undefined, undefined, [1, 1, 0.2, 0.2]] as const),
          )
        })
    // Along its foot a trough of tin, and the tube before it. One is out.
    m.with({ gloss: 0.7 }, () =>
      m.box([at, TOP - 0.12, 0.1], [wide - 0.05, 0.13, 0.1], 0x8e96a2, {
        soft: 0.012,
      }),
    )
    const isOut = mess(own + 12) > 0.86
    m.with(isOut ? { gloss: 0.9 } : { glow: 1.7 }, () =>
      m.rod(
        [
          [at - wide * 0.42, TOP - 0.05, 0.2],
          [at + wide * 0.42, TOP - 0.05, 0.2],
        ],
        ...([0.034, isOut ? 0x5a606a : COLD, 6] as const),
      ),
    )
    for (const side of [-1, 1])
      m.box(
        [at + side * wide * 0.44, TOP - 0.1, 0.18],
        ...([[0.05, 0.1, 0.12], 0x5a606a, { soft: 0 }] as const),
      )
  }
}

/** On the two sides that are seen. It goes away with the roof too. */
export const edgeCanopy = (
  { m }: Pick<Tools, "m">,
  { x, y: z, width, depth }: Piece,
  part: number,
) =>
  m.with({ house: part }, () => {
    m.at({ x, z: z + depth }, () => edge(m, width, 3))
    m.at({ x: x + width, z: z + depth, turn: 1 }, () => edge(m, depth, 30))
  })
