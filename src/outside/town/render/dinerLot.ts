import type { HouseId } from "@/src/outside/town/sim/map/kinds"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import type { Mason, Vec } from "./mason"
import { blot, puddle, trail } from "./stains"

/*
 * What lies on the lot before the diner: the tracks of those who came, and of one who left in a
 * hurry, water in the ruts, oil, what the firs let fall, and what people drop. One walks over all
 * of it, and none of it can be picked up, so there is nothing here that one would want to.
 */

const houseOf = (id: HouseId) => ROADSIDE.houses.find((each) => each.id === id)!
const DINER = houseOf("diner")
const FRONT = DINER.y + DINER.depth
/** The lot itself, and where one drives in from the road. */
const LOT = {
  ...{ x: DINER.x - 1.8, width: DINER.width + 5.6, z: FRONT, depth: 9.4 },
}
const GATE = { x: DINER.x + 12, z: LOT.z + LOT.depth + 0.5 }
export type Spot = readonly [x: number, z: number]

const PARKED = ROADSIDE.things
  .filter(
    ({ kind, x, y }) =>
      (kind === "car" || kind === "van") &&
      x > LOT.x &&
      x < LOT.x + LOT.width &&
      y > LOT.z &&
      y < LOT.z + LOT.depth,
  )
  .map(({ x, y, width, depth }): Spot => [x + width / 2, y + depth / 2])
/** Where nobody stands any more */
const LEFT: Spot = [DINER.x + 10.6, FRONT + 4.1]
/** Where tracks end */
export const WHEELS: readonly Spot[] = PARKED

const [MUD, DAMP, OIL] = [0x54463a, 0x76664f, 0x14131a]
const [WATER, NEEDLES] = [0x141a28, 0x8a6440]
/** Each lies a hair over the last, for none to flicker. */
const HIGH = { worn: 0.012, mud: 0.016, track: 0.02, rim: 0.024, water: 0.03 }
const LITTER = 0.036

const curve = (from: Spot, by: Spot, to: Spot, share: number): Spot => {
  const on = (i: 0 | 1) =>
    (1 - share) ** 2 * from[i] +
    2 * share * (1 - share) * by[i] +
    share ** 2 * to[i]
  return [on(0), on(1)]
}
/** What the wheels of a car leave, on both sides of its middle. */
export const tracks = (
  m: Mason,
  [from, by, to]: readonly [Spot, Spot, Spot],
  { wide = 0.24, worn = 0.42, color = MUD } = {},
) => {
  const steps = 14
  for (const side of [-0.72, 0.72]) {
    const points = Array.from({ length: steps + 1 }, (_, i): Vec => {
      const [here, next] = [i, i + 0.01].map((each) =>
        curve(from, by, to, each / steps),
      )
      const [dx, dz] = [next[0] - here[0], next[1] - here[1]]
      const long = Math.hypot(dx, dz) || 1
      const off = side + (mess(i + side * 5) - 0.5) * 0.06
      return [
        here[0] - (dz / long) * off,
        HIGH.track,
        here[1] + (dx / long) * off,
      ]
    })
    trail(m, points, wide, color, { worn })
    // The tread, pressed up beside it
    trail(
      m,
      points.map(([x, y, z]): Vec => [x + 0.13, y + 0.002, z + 0.05]),
      ...([0.09, 0x9a8a72, { worn: 0.55 }] as const),
    )
  }
}

const ground = (m: Mason) => {
  // Where everybody drives it is packed hard and dark, and beside that stones lie loose.
  const [gx, gz] = [GATE.x, GATE.z]
  const lane = (to: Spot, wide: number) =>
    trail(
      m,
      Array.from({ length: 9 }, (_, i): Vec => {
        const [x, z] = curve([gx, gz], [gx, gz - 4], to, i / 8)
        return [x, HIGH.worn, z]
      }),
      ...([wide, 0x7d6d58, { worn: 0.3 }] as const),
    )
  lane([DINER.x + 9, FRONT + 1.8], 3.4)
  lane([DINER.x + 4.4, FRONT + 2.4], 3)
  lane([DINER.x + 16, FRONT + 2.6], 3)
  const patches = [
    [1, 1.6, 1.5, 0.8, 0xaa9a80],
    [12.4, 2.1, 1.2, 0.9, DAMP],
    [18.6, 1.9, 1.7, 0.8, DAMP],
    [19.4, 6.4, 1.6, 1.5, 0xaa9a80],
    [13.4, 6.7, 1.3, 1, 0xaa9a80],
    [5, 8.3, 2, 0.8, DAMP],
    [0, 7.2, 1.3, 1.5, DAMP],
    [21.4, 3.6, 0.9, 1.4, DAMP],
  ] as const
  for (const [x, z, wide, deep, color] of patches)
    blot(m, [DINER.x + x, HIGH.mud, FRONT + z], [wide, deep], color, {
      ...{ seed: x * 3 + z, whole: 0.3, worn: [0.4, 1] },
    })
}

const wheels = (m: Mason) => {
  for (const [i, spot] of PARKED.entries())
    tracks(m, [[GATE.x - 1.5 + i, GATE.z], [spot[0], GATE.z - 0.6], spot])
  // One came in like the others, and then went out backwards and round, all at once.
  tracks(m, [[GATE.x, GATE.z], [LEFT[0], GATE.z - 1], LEFT], { worn: 0.6 })
  tracks(
    m,
    [LEFT, [LEFT[0] + 0.4, LEFT[1] + 3.4], [LEFT[0] + 5.4, GATE.z - 0.3]],
    { wide: 0.32, worn: 0.12, color: 0x2a2424 },
  )
}

const RUTS = [
  // So far from the wall one sees all of its neon in them.
  [4.1, 1.75, 1.5, 0.85],
  [13.4, 1.85, 1.75, 0.8],
  [19.8, 2.9, 0.9, 0.7],
  [8.4, 5.5, 1.1, 0.6],
  [12.7, 8, 1.5, 0.55],
  [-0.4, 3.6, 0.6, 1],
  [17.9, 8.2, 0.9, 0.5],
] as const

/** Water stands in the ruts, with a rim of mud. */
const water = (m: Mason) => {
  for (const [x, z, wide, deep] of RUTS) {
    const seed = x * 5 + z
    const [cx, cz] = [DINER.x + x, FRONT + z]
    blot(m, [cx, HIGH.rim, cz], [wide * 1.35, deep * 1.45], MUD, {
      ...{ seed, whole: 0.72, worn: [0.05, 1], sides: 16 },
    })
    puddle(m, [cx, HIGH.water, cz], [wide * 1.15, deep * 1.2], { seed })
  }
}

/** Under each engine, and where one stood for years */
const oil = (m: Mason) => {
  for (const [i, [x, z]] of [...PARKED, LEFT, LEFT].entries()) {
    const by = i === PARKED.length + 1 ? 0.7 : 0
    const at: Vec = [x + by + 0.1, HIGH.rim + 0.002, z - 1.4 + by * 1.6]
    blot(m, at, [0.42 - by * 0.25, 0.5 - by * 0.3], OIL, {
      ...{ seed: i * 11, whole: 0.5, worn: [0, 1], gloss: 0.6 },
    })
  }
  for (let i = 0; i < 14; i += 1) {
    const [x, z] = LEFT
    const by = mess(i + 3) * 0.07
    blot(
      m,
      [
        x + (mess(i) - 0.5) * 1.3,
        HIGH.rim + 0.002,
        z - 1.4 + (mess(i + 40) - 0.5) * 1.7,
      ],
      [0.05 + by, 0.05 + by],
      OIL,
      ...([{ seed: i, sides: 6, gloss: 0.6 }] as const),
    )
  }
}

const stones = (m: Mason) => {
  for (let i = 0; i < 260; i += 1) {
    const [x, z] = [
      LOT.x + mess(i + 200) * LOT.width,
      LOT.z + 0.35 + mess(i + 500) * (LOT.depth - 0.4),
    ]
    // Wheels push them aside.
    if (Math.abs(x - GATE.x) < 2.4 && z > FRONT + 5 && i % 4 !== 0) continue
    const size = 0.025 + mess(i + 7) ** 3 * 0.06
    m.ball(
      [x, size * 0.4, z],
      [size * 1.25, size * 0.8, size],
      mixed(0x8a7c6c, 0xc4b8a6, mess(i + 9)),
      5,
      3,
    )
  }
}

/** One that has fallen, and curls */
export const leaf = (m: Mason, [x, z]: Spot, seed: number) =>
  m.at({ x, y: LITTER + 0.006, z, turn: mess(seed + 7) * 4 }, () => {
    const color = mixed(0xa8452e, 0xd09a3e, mess(seed + 14))
    m.flap([-0.09, 0, 0.03], [0.02, 0.02, 0.08], [0.02, 0.01, -0.08], color)
    m.flap([0.02, 0.02, 0.08], [0.11, 0.05, 0], [0.02, 0.01, -0.08], color)
  })

/** What the wind puts against whatever stands in its way */
const blownThere = (m: Mason) => {
  const drifts = [
    ...[0.9, 3.4, 5.9, 11.5, 14.4, 17].map(
      (x, i) => [x, 0.24, 0.9 + mess(i) * 0.5, 0.17] as const,
    ),
    [-1.3, 4.6, 0.35, 2.8],
    [21.8, 6.6, 0.45, 2.2],
    [3, 9.2, 3.2, 0.35],
    [19.6, 9.1, 2.2, 0.4],
    [7.8, 9.3, 1.4, 0.35],
  ] as const
  for (const [x, z, wide, deep] of drifts)
    blot(m, [DINER.x + x, LITTER, FRONT + z], [wide, deep], NEEDLES, {
      ...{ seed: x + z, whole: 0.4, worn: [0.2, 1], sides: 12 },
    })
  // Needles by themselves, closer together near the edges
  for (let i = 0; i < 330; i += 1) {
    const edge = i % 3
    const [a, b] = [mess(i + 11), mess(i + 611)]
    const x = LOT.x + (edge === 1 ? a ** 3 * 0.4 : a) * LOT.width
    const z =
      LOT.z + 0.1 + (edge === 0 ? 1 - b ** 2 * 0.3 : b) * (LOT.depth - 0.2)
    m.lying(
      [x, LITTER + 0.004, z],
      [0.12 + mess(i + 9) * 0.12, 0.022],
      mixed(NEEDLES, 0x4f6a44, mess(i + 20)),
      mess(i + 30) * 4,
    )
  }
  for (let i = 0; i < 46; i += 1) {
    const isWall = i % 3 === 0
    const x = LOT.x + mess(i + 80) * LOT.width
    const z = isWall
      ? LOT.z + 0.15 + mess(i) * 0.4
      : LOT.z + mess(i + 95) * LOT.depth
    leaf(m, [x, z], i)
  }
}

/** Some blades of a weed */
export const tuft = (m: Mason, [x, z]: Spot, own: number) => {
  for (let i = 0; i < 9; i += 1) {
    const way = mess(own * 9 + i) * Math.PI * 2
    const [dx, dz] = [Math.sin(way), Math.cos(way)]
    const foot = 0.05 * mess(i + own)
    const [px, pz] = [x + dx * foot, z + dz * foot]
    const long = 0.09 + mess(own + i * 3) * 0.08
    m.flap(
      [px - 0.015, 0.01, pz + 0.012],
      [px + 0.015, 0.01, pz - 0.012],
      [
        px + dx * long * 0.7,
        0.1 + mess(i + own * 2) * 0.09,
        pz + Math.max(-0.1, Math.min(0.1, dz * long)),
      ],
      mixed(0x5d7a42, 0xa09a5a, mess(own + i)),
    )
  }
}

/** Weeds, wherever nobody drives */
const weeds = (m: Mason) => {
  const spots: Spot[] = [
    ...[0.6, 3.95, 7.1, 14, 17.6].map((x): Spot => [x, 0.17]),
    ...Array.from({ length: 22 }, (_, i): Spot => {
      const by = mess(i + 71)
      return i % 2
        ? [mess(i + 3) * 24 - 1.6, 9 + by * 0.3]
        : [(i % 4 ? 21.4 : -1.5) + by * 0.3, 0.6 + mess(i + 13) * 8.4]
    }),
  ]
  spots.forEach(([x, z], own) => tuft(m, [DINER.x + x, FRONT + z], own))
}

/** With its lid beside it */
export const paperCup = (m: Mason, color: number) => {
  const lies = (from: number, to: number, wide: number, own: number) =>
    m.rod(
      [
        [from, 0.05, 0],
        [to, 0.054, 0],
      ],
      ...([wide, own, 9] as const),
    )
  lies(-0.08, 0.08, 0.055, 0xe8e0d0)
  lies(-0.02, 0.04, 0.058, color)
  m.lying([0.17, 0, 0.12], [0.12, 0.11], 0xd8d0c4, 0.3)
}

/** Somebody packed too much, and somebody waited for long. */
const people = (m: Mason) => {
  const at = (x: number, z: number, turn: number, make: () => void) =>
    m.at({ x: DINER.x + x, y: LITTER + 0.004, z: FRONT + z, turn }, make)
  // A bowl for somebody's dog, and the leash, still tied to the wall
  at(12.35, 0.42, 0, () => {
    m.with({ gloss: 0.7 }, () =>
      m.lathe(
        [0, 0, 0],
        [
          [0.15, 0],
          [0.12, 0.08],
          [0.1, 0.08],
          [0.09, 0.03],
          [0, 0.03],
        ],
        (row) => (row > 1 ? WATER : 0xb23a3a),
        12,
      ),
    )
    m.rod(
      [
        [-0.42, 0.46, -0.32],
        [-0.4, 0.1, -0.22],
        [-0.3, 0.015, 0.05],
        [-0.55, 0.015, 0.3],
        [-0.2, 0.015, 0.42],
        [0.1, 0.015, 0.34],
      ],
      ...([0.014, 0x3a6a9a, 4] as const),
    )
    m.with({ gloss: 1 }, () =>
      m.box([-0.42, 0.42, -0.35], [0.06, 0.07, 0.05], 0xc4ccd8, { soft: 0 }),
    )
  })
  // Clothes that fell out of a suitcase on its way to the car
  const shirt = (x: number, z: number, turn: number, color: number) =>
    at(x, z, turn, () => {
      m.lying([0, 0, 0], [0.36, 0.42], color)
      for (const side of [-1, 1]) {
        m.at({ x: side * 0.24, z: -0.12, turn: side * -0.35 }, () =>
          m.lying([0, 0.002, 0], [0.24, 0.14], mixed(color, 0x1a1420, 0.12)),
        )
      }
      m.lying(
        [0.03, 0.006, 0.02],
        [0.025, 0.36],
        mixed(color, 0x1a1420, 0.3),
        0.06,
      )
      m.lying([0, 0.006, -0.19], [0.12, 0.05], mixed(color, 0x1a1420, 0.5))
      m.lying(
        [-0.09, 0.008, 0.1],
        [0.15, 0.025],
        mixed(color, 0xffffff, 0.3),
        0.3,
      )
    })
  shirt(8.05, 3.1, 0.4, 0x5a8aa8)
  shirt(7.95, 6.6, 1.7, 0xd8c8a0)
  for (const [x, z, turn, color] of [
    [8.35, 4, 0.7, 0xd8d0c4],
    [8, 4.6, 2.1, 0xb84a4a],
    [8.6, 6.1, 1.2, 0xd8d0c4],
  ] as const)
    at(x, z, turn, () => {
      m.lying([0, 0, 0], [0.22, 0.075], color)
      m.lying([0.1, 0.002, 0.045], [0.075, 0.13], color)
      m.lying([-0.09, 0.004, 0], [0.03, 0.08], 0x4a5a7a)
    })
  // The way there on a map, folded wrong
  at(4.75, 2.55, 0.35, () => {
    for (let i = 0; i < 4; i += 1)
      m.patch(
        [
          [-0.34 + i * 0.17, i % 2 ? 0.035 : 0, 0.22],
          [-0.17 + i * 0.17, i % 2 ? 0 : 0.035, 0.22],
          [-0.17 + i * 0.17, i % 2 ? 0 : 0.035, -0.22],
          [-0.34 + i * 0.17, i % 2 ? 0.035 : 0, -0.22],
        ],
        i % 2 ? 0xcfd8b8 : 0xe4e2c4,
      )
    for (const [a, b] of [
      [-0.28, -0.1],
      [-0.1, 0.06],
      [0.06, 0.24],
    ])
      m.lying([(a + b) / 2, 0.042, b * 0.4], [0.2, 0.014], 0xb8443a, a * 0.8)
  })
  // Who waited by the door smoked, and had coffee.
  for (let i = 0; i < 17; i += 1)
    at(6.7 + mess(i + 2) * 0.9, 0.35 + mess(i + 44) * 0.9, mess(i) * 4, () => {
      m.lying([0, 0, 0], [0.05, 0.02], 0xe8dcc4)
      m.lying([0.035, 0, 0], [0.025, 0.02], 0xc08040)
    })
  const cup = (x: number, z: number, turn: number, color: number) =>
    at(x, z, turn, () => paperCup(m, color))
  cup(6.6, 1.5, 0.6, 0xb8443a)
  cup(16.9, 1.1, 2.3, 0x3a6a8a)
  cup(18.2, 7.6, 1.1, 0xb8443a)
  // What was left of dinner, in its box, and what it was wrapped in
  at(17.8, 5.2, 0.5, () => {
    m.lying([0, 0, 0], [0.34, 0.26], 0xd8c49a)
    m.box([0, 0, -0.14], [0.34, 0.12, 0.015], 0xc8b080, { soft: 0 })
    for (let i = 0; i < 7; i += 1)
      m.lying(
        [(mess(i) - 0.5) * 0.4, 0.008 + i * 0.002, (mess(i + 5) - 0.3) * 0.4],
        ...([[0.1, 0.018], 0xe0a840, mess(i + 9) * 4] as const),
      )
  })
  for (const [x, z] of [
    [2.2, 1.1],
    [10.4, 7.2],
    [19.2, 4.9],
    [15.4, 0.8],
  ])
    at(x, z, mess(x) * 4, () => {
      m.lying([0, 0, 0], [0.26, 0.19], 0xd4d0c4)
      m.flap([0.13, 0, 0.09], [0.13, 0, -0.09], [0.05, 0.07, 0.02], 0xb8b4a8)
      m.lying([-0.03, 0.004, 0], [0.14, 0.02], 0x8a8684, 0.05)
      m.lying([-0.03, 0.004, 0.05], [0.16, 0.014], 0x8a8684)
    })
  // One mitten, a small one
  at(14.9, 2.3, 0.8, () => {
    m.ball([0, 0.02, 0], [0.07, 0.03, 0.1], 0xc8506a, 8, 4)
    m.ball([0.075, 0.02, 0.02], [0.03, 0.022, 0.045], 0xc8506a, 6, 3)
    m.box([0, 0, -0.11], [0.11, 0.045, 0.05], 0xe8d8c8, { soft: 0.015 })
  })
  // Wet feet went from the water to the door, and not back.
  for (let i = 0; i < 11; i += 1) {
    const share = i / 10
    const [x, z] = [12 - share * 3, 1.7 - share * 0.75]
    at(x, z + (i % 2 ? 0.08 : -0.08), 1.08, () => {
      blot(m, [0, -0.006, 0.05], [0.05, 0.075], 0x2c2628, {
        ...{ worn: [share * 0.5, 1], sides: 7, whole: 0.6 },
      })
      blot(m, [0, -0.006, -0.075], [0.04, 0.04], 0x2c2628, {
        ...{ worn: [share * 0.5, 1], sides: 6, whole: 0.6 },
      })
    })
  }
}

/** The boards before the door: gaps, nails, a mat, and mud on all of it. */
const threshold = (m: Mason) => {
  const [cx, cz] = [DINER.x + 9, FRONT + 0.98]
  m.with({ layer: "carpet" }, () =>
    m.lying([cx, HIGH.track, cz - 0.02], [1.5, 0.72], 0x3e3a42),
  )
  for (const side of [-1, 1])
    m.lying(
      [cx, HIGH.track + 0.004, cz - 0.02 + side * 0.34],
      [1.5, 0.04],
      0x8a3a48,
    )
  for (let i = 0; i < 5; i += 1)
    for (const side of [-1, 1])
      m.lying(
        [cx + side * 1.28, HIGH.track, FRONT + 0.6 + i * 0.2],
        ...([[0.03, 0.03], PAINT.dark] as const),
      )
  blot(m, [cx + 0.2, HIGH.rim, cz + 0.3], [1.5, 0.75], MUD, {
    ...{ seed: 8, whole: 0.35, worn: [0.6, 1] },
  })
}

export const layOnLot = ({ m }: Pick<Tools, "m">) => {
  ground(m)
  wheels(m)
  water(m)
  oil(m)
  threshold(m)
  stones(m)
  blownThere(m)
  weeds(m)
  people(m)
}

/** Its middle, for it to be drawn when that is near. */
export const LOT_AT = { x: LOT.x + LOT.width / 2, z: LOT.z + LOT.depth / 2 }
