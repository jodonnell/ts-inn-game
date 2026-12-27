import type { HouseId, Piece } from "@/src/outside/town/sim/map/kinds"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { mixed } from "@/src/shared/render/shapes"
import { mess, PAINT, type Tools } from "./building"
import { leaf, paperCup, type Spot, tracks, tuft } from "./dinerLot"
import type { Mason, Vec } from "./mason"
import { blot, puddle, trail } from "./stains"

/*
 * What lies about the pumps: concrete in slabs that have sunk and cracked, with all that ever
 * dripped on it, asphalt that was patched and patched again, and what the wind brings in from
 * the woods. One walks over all of it.
 */

const houseOf = (id: HouseId) => ROADSIDE.houses.find((each) => each.id === id)!
const STATION = houseOf("gasStation")
const CANOPY = houseOf("canopy")
const FRONT = STATION.y + STATION.depth
/** Where the asphalt begins, and where the road does */
const [EDGE, ROAD] = [FRONT + 2.8, FRONT + 17]
const [WEST, EAST] = [CANOPY.x - 3, CANOPY.x + 20]

const isHere = ({ x, y }: Readonly<{ x: number; y: number }>) =>
  x > WEST && x < EAST && y > FRONT && y < ROAD
const things = ROADSIDE.things.filter(isHere)
const middleOf = ({ x, y, width, depth }: Piece): Spot => [
  x + width / 2,
  y + depth / 2,
]
const PARKED = things.filter(({ kind }) => kind === "car").map(middleOf)
const PUMPS = things.filter(({ kind }) => kind === "fuelPump").map(middleOf)
/** On the side of each pump that its hose is on, and on the other one. */
const LANES = [...new Set(PUMPS.map(([x]) => x))]
const AT_PUMPS = PUMPS.flatMap(([x, z]): Spot[] => [
  [x + 2.35, z + 0.3],
  ...(x === LANES[0] ? [[x - 2.3, z - 0.2] as const] : []),
])
/** Where cars stand, and where they always did */
export const STOOD: readonly Spot[] = [...PARKED, ...AT_PUMPS]
/** The rows of slabs that the pumps stand on */
const ISLANDS = LANES.map((x) => {
  const zs = PUMPS.filter(([px]) => px === x).map(([, z]) => z)
  const middle = (Math.min(...zs) + Math.max(...zs)) / 2
  return { x: x - 0.05, z: middle + 0.05, wide: 1.7, deep: 5.2 }
})

const [OIL, TAR, SOOT] = [0x101014, 0x1a1c22, 0x26282e]
const [CONCRETE, SAND] = [0x7c8084, 0x8c887c]
const [WHITE, YELLOW] = [0xa8a898, 0xb08a34]
const [NEEDLES, MOSS] = [0x8a6440, 0x3c5230]
/** Each lies a hair over the last, for none to flicker. */
const HIGH = {
  ...{ slab: 0.012, crack: 0.016, dirt: 0.018, track: 0.021 },
  ...{ paint: 0.025, oil: 0.028, water: 0.032, litter: 0.037 },
}

/** The slabs under the canopy, each poured on another day, with tar between them. */
const concrete = (m: Mason) => {
  const [x0, z0] = [CANOPY.x + 0.1, CANOPY.y + 0.1]
  const [wide, deep] = [CANOPY.width - 0.2, CANOPY.depth - 0.2]
  const [many, rows] = [6, 3]
  const [w, d] = [wide / many, deep / rows]
  m.lying([x0 + wide / 2, 0.008, z0 + deep / 2], [wide, deep], TAR)
  for (let i = 0; i < many; i += 1)
    for (let row = 0; row < rows; row += 1) {
      const own = i * 7 + row
      const [x, z] = [x0 + (i + 0.5) * w, z0 + (row + 0.5) * d]
      m.with({ layer: "plaster" }, () =>
        m.lying(
          [x, HIGH.slab, z],
          [w - 0.055, d - 0.055],
          mixed(CONCRETE, mess(own) > 0.5 ? 0x5e646c : 0x8e8c86, mess(own + 3)),
        ),
      )
      // A corner that broke off, and was filled up
      if (mess(own + 5) > 0.72)
        blot(
          m,
          [x + w * 0.36, HIGH.crack, z + d * 0.32],
          ...([
            [0.42, 0.34],
            TAR,
            { seed: own, whole: 0.8, sides: 7 },
          ] as const),
        )
    }
}

/** From here to there, never straight */
const crack = (m: Mason, from: Spot, to: Spot, wide: number, seed: number) => {
  const steps = 9
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dz)
  const points = Array.from({ length: steps + 1 }, (_, i): Vec => {
    const off = i % steps === 0 ? 0 : (mess(seed + i * 3) - 0.5) * 0.5
    return [
      from[0] + (dx * i) / steps - (dz / long) * off,
      HIGH.crack,
      from[1] + (dz * i) / steps + (dx / long) * off,
    ]
  })
  trail(m, points, wide, TAR, { worn: 0.1, ends: 0.8 })
}

const asphalt = (m: Mason) => {
  const at = (x: number, z: number): Spot => [CANOPY.x + x, FRONT + z]
  crack(m, at(-2.6, 6), at(0.8, 9.2), 0.09, 1)
  crack(m, at(0.8, 9.2), at(1.4, 15.8), 0.08, 5)
  crack(m, at(4.6, 11), at(7.6, 16.4), 0.1, 9)
  crack(m, at(7.2, 13.6), at(12.8, 13), 0.07, 13)
  crack(m, at(15.3, 4), at(19.6, 7.6), 0.09, 17)
  crack(m, at(13, 11.2), at(16.4, 16.2), 0.08, 21)
  crack(m, at(2.2, 7.6), at(6.4, 9.6), 0.05, 25)
  crack(m, at(9.8, 5), at(14.6, 6.3), 0.05, 29)
  // Squares of newer asphalt, sealed all round with tar
  for (const [x, z, wide, deep, turn] of [
    [2.6, 12.4, 2.2, 1.4, 0.04],
    [17.6, 10.6, 1.7, 2.4, -0.05],
    [11.6, 14.8, 2.8, 1, 0.02],
  ] as const) {
    const [px, pz] = at(x, z)
    m.at({ x: px, z: pz, turn }, () => {
      m.with({ layer: "asphalt" }, () =>
        m.lying([0, HIGH.slab, 0], [wide, deep], 0x3a3d46),
      )
      const corners: Vec[] = [
        [-wide / 2, HIGH.crack, -deep / 2],
        [wide / 2, HIGH.crack, -deep / 2],
        [wide / 2, HIGH.crack, deep / 2],
        [-wide / 2, HIGH.crack, deep / 2],
      ]
      for (let i = 0; i < 4; i += 1)
        trail(
          m,
          [corners[i], corners[(i + 1) % 4]],
          ...([0.13, TAR, { worn: 0.05, ends: 0.3, gloss: 0.4 }] as const),
        )
    })
  }
  // It crumbles where the gravel begins, and moss comes in from the woods.
  for (let i = 0; i < 13; i += 1)
    blot(
      m,
      [WEST + 1 + i * 1.75, HIGH.dirt, EDGE + (mess(i) - 0.3) * 0.9],
      [1.25, 0.34 + mess(i + 3) * 0.5],
      i % 3 ? SAND : 0x6a6458,
      { seed: i * 5, whole: 0.35, worn: [0.35, 1] },
    )
  for (let i = 0; i < 9; i += 1) {
    const isWest = i < 5
    blot(
      m,
      [
        isWest ? WEST + 0.6 + mess(i) * 0.3 : EAST - 0.5 - mess(i) * 0.2,
        HIGH.dirt + 0.001,
        EDGE + 1 + (isWest ? i * 2.7 : (i - 5) * 3.6),
      ],
      [0.5 + mess(i + 5) * 0.4, 1.1 + mess(i + 8) * 0.7],
      MOSS,
      { seed: i * 3, whole: 0.35, worn: [0.15, 1] },
    )
  }
}

/** Lines that were painted when there were cars enough to need them */
const paint = (m: Mason) => {
  const line = (
    from: Spot,
    to: Spot,
    wide: number,
    color: number,
    worn = 0.45,
  ) =>
    trail(
      m,
      Array.from({ length: 5 }, (_, i): Vec => [
        from[0] + ((to[0] - from[0]) * i) / 4,
        HIGH.paint,
        from[1] + ((to[1] - from[1]) * i) / 4,
      ]),
      ...([wide * 1.5, color, { worn, ends: 0.6 }] as const),
    )
  // The way in, and the way out
  const arrow = (x: number, z: number, way: 1 | -1) => {
    line([x, z + way * 0.9], [x, z - way * 0.4], 0.17, WHITE)
    m.with({ layer: "worn", gloss: 0 }, () => {
      const [l, r] = way > 0 ? [-1, 1] : [1, -1]
      const tip: Vec = [x, HIGH.paint + 0.001, z - way * 1.05]
      m.patch(
        [
          [x + l * 0.36, HIGH.paint + 0.001, z - way * 0.3],
          [x + r * 0.36, HIGH.paint + 0.001, z - way * 0.3],
          ...([tip, tip] as const),
        ],
        ...([WHITE, undefined, undefined, [0.5, 0.45, 0.6, 0.6]] as const),
      )
    })
  }
  arrow(LANES[0] + 2.4, CANOPY.y + 9.6, 1)
  arrow(LANES[1] + 2.6, CANOPY.y + 10.4, -1)
  // Where to park for what they sell, aslant
  for (let i = 0; i < 4; i += 1)
    line(
      [CANOPY.x + 15.9 + i * 0.12, EDGE + 1.2 + i * 2.5],
      [CANOPY.x + 19.2, EDGE + 0.5 + i * 2.5],
      ...([0.1, WHITE] as const),
    )
  // A kerb about each island, yellow where nobody has driven over it yet
  for (const { x, z, wide, deep } of ISLANDS) {
    const [w, d] = [wide / 2, deep / 2]
    const kerb = (
      cx: number,
      cz: number,
      w1: number,
      d1: number,
      own: number,
    ) => {
      const long = Math.max(w1, d1)
      const many = Math.round(long / 0.85)
      for (let i = 0; i < many; i += 1) {
        const by = (i + 0.5) / many - 0.5
        const isWorn = mess(own + i) > 0.62
        const isAlong = w1 > d1
        m.with({ layer: "plaster" }, () =>
          m.box(
            [cx + (isAlong ? by * w1 : 0), 0, cz + (isAlong ? 0 : by * d1)],
            [
              isAlong ? w1 / many - 0.02 : w1,
              0.065 + mess(own + i + 4) * 0.012,
              isAlong ? d1 : d1 / many - 0.02,
            ],
            isWorn
              ? 0x8e8f8c
              : mixed(YELLOW, 0x8e8f8c, mess(own + i * 3) * 0.6),
            { soft: 0.02 },
          ),
        )
      }
    }
    kerb(x - w, z, 0.13, deep, x)
    kerb(x + w, z, 0.13, deep, x + 9)
    kerb(x, z - d, wide - 0.14, 0.13, x + 20)
    kerb(x, z + d, wide - 0.14, 0.13, x + 30)
    // What was spilled there
    for (const side of [-1.5, 1.5])
      blot(
        m,
        [x + 0.3, HIGH.oil, z + side],
        ...([
          [0.75, 0.62],
          SOOT,
          {
            ...{ seed: x + side, whole: 0.3, worn: [0.3, 1] as const },
          },
        ] as const),
      )
  }
}

const driven = (m: Mason) => {
  const black = { color: SOOT, worn: 0.62 }
  // Through each of the lanes, and out to the road again
  for (const [i, x] of [
    LANES[0] - 2.3,
    LANES[0] + 2.35,
    LANES[1] + 2.35,
  ].entries()) {
    const [near, far] = [CANOPY.y + CANOPY.depth + 1, CANOPY.y - 0.6]
    tracks(
      m,
      [
        [x, near],
        [x + 0.05, near - 4],
        [x, far],
      ],
      black,
    )
    tracks(
      m,
      [
        [CANOPY.x + 5 + i * 2.6, ROAD + 0.8],
        [x, ROAD - 2.4],
        [x, near],
      ],
      ...([{ ...black, worn: 0.7 }] as const),
    )
  }
  // One didn't pay.
  tracks(
    m,
    [
      [LANES[1] + 2.5, CANOPY.y + 5],
      [LANES[1] + 2.4, CANOPY.y + 9.4],
      [LANES[1] + 6.4, ROAD + 0.6],
    ],
    { wide: 0.34, worn: 0.1, color: 0x121318 },
  )
  for (const [i, [x, z]] of STOOD.entries()) {
    const size = 0.34 + mess(i + 2) * 0.3
    blot(m, [x + 0.08, HIGH.oil, z - 0.9], [size * 1.7, size * 2], SOOT, {
      ...{ seed: i * 7, whole: 0.3, worn: [0.35, 1] },
    })
    blot(m, [x + 0.05, HIGH.oil + 0.002, z - 1], [size, size * 1.1], OIL, {
      ...{ seed: i * 13, whole: 0.5, worn: [0, 1], gloss: 0.7 },
    })
    for (let drop = 0; drop < 5; drop += 1) {
      const own = i * 9 + drop
      const wide = 0.04 + mess(own) * 0.07
      blot(
        m,
        [
          x + (mess(own + 4) - 0.5) * 1.3,
          HIGH.oil + 0.002,
          z + (mess(own + 6) - 0.6) * 2.4,
        ],
        ...([[wide, wide], OIL, { seed: own, sides: 6, gloss: 0.7 }] as const),
      )
    }
  }
}

/** Where the rain should go, and where it goes */
const water = (m: Mason) => {
  const [dx, dz] = [CANOPY.x + 5, CANOPY.y + CANOPY.depth + 0.65]
  blot(m, [dx, HIGH.dirt + 0.002, dz], [1.5, 0.8], SOOT, {
    ...{ seed: 4, whole: 0.4, worn: [0.1, 1] },
  })
  m.lying([dx, HIGH.oil, dz], [1.5, 0.36], 0x07080a)
  m.with({ gloss: 0.6 }, () => {
    for (const side of [-1, 1])
      m.box([dx, 0, dz + side * 0.2], [1.6, 0.045, 0.05], 0x4a4c52, { soft: 0 })
    for (let i = 0; i < 17; i += 1)
      m.box(
        [dx - 0.72 + i * 0.09, 0, dz],
        ...([
          [0.032, 0.042, 0.37],
          mixed(0x4e5056, 0x6a4030, mess(i)),
          {
            soft: 0,
          },
        ] as const),
      )
  })
  for (const [x, z, wide, deep] of [
    [-0.9, 5.2, 0.9, 1.3],
    [2.1, 12.8, 1.5, 0.75],
    [6.9, 2.1, 1.3, 0.55],
    [10.9, 12.2, 1.7, 0.65],
    [8.1, 15.4, 1.3, 0.6],
    [16.9, 7.2, 0.8, 1.2],
    [15.2, 14.4, 1.4, 0.7],
  ] as const) {
    const [px, pz, seed] = [CANOPY.x + x, FRONT + z, x * 3 + z]
    blot(m, [px, HIGH.oil + 0.001, pz], [wide * 1.3, deep * 1.4], 0x2c2e36, {
      ...{ seed, whole: 0.7, worn: [0.1, 1], sides: 16 },
    })
    puddle(m, [px, HIGH.water, pz], [wide * 1.1, deep * 1.15], { seed })
  }
}

/** Who drives over it rings a bell in the shop. Nobody comes out any more. */
const bellHose = (m: Mason) => {
  const z = CANOPY.y + CANOPY.depth - 0.25
  const [from, to] = [LANES[0] + 1.1, LANES[1] + 4]
  m.with({ gloss: 0.5 }, () => {
    m.rod(
      Array.from({ length: 12 }, (_, i): Vec => [
        from + ((to - from) * i) / 11,
        HIGH.litter,
        z + Math.sin(i * 1.3) * 0.05,
      ]),
      ...([0.028, 0x17171b, 5] as const),
    )
    m.rod(
      [
        [from, HIGH.litter, z],
        [from - 0.25, HIGH.litter, z - 0.8],
        [from + 0.02, HIGH.litter, z - 4],
        [from + 0.1, HIGH.litter, CANOPY.y - 1],
        [from - 0.3, HIGH.litter, FRONT + 0.9],
        [from - 0.4, 0.06, FRONT + 0.06],
      ],
      ...([0.02, 0x1d1d22, 5] as const),
    )
  })
  for (const x of [from + 0.3, to - 0.2])
    m.box([x, 0, z], [0.12, 0.075, 0.16], 0x6a6c72, { soft: 0.015 })
}

const stones = (m: Mason) => {
  for (let i = 0; i < 230; i += 1) {
    const isEdge = i % 5 !== 0
    const x = WEST + 0.2 + mess(i + 200) * (EAST - WEST - 0.4)
    const z = isEdge
      ? FRONT + 0.3 + mess(i + 500) ** 0.8 * 3.4
      : EDGE + mess(i + 700) * (ROAD - EDGE)
    const size = 0.025 + mess(i + 7) ** 3 * 0.06
    m.ball(
      [x, size * 0.4, z],
      [size * 1.25, size * 0.8, size],
      mixed(0x6c6a6a, 0xb0aca2, mess(i + 9)),
      ...([5, 3] as const),
    )
  }
}

const blownThere = (m: Mason) => {
  for (const [x, z, wide, deep] of [
    [0.6, 0.35, 1.1, 0.2],
    [6.4, 0.4, 0.8, 0.18],
    [8.8, 0.35, 1.2, 0.2],
    [16.2, 0.4, 0.9, 0.2],
    [2.7, 7, 0.16, 1.9],
    [9.1, 7.4, 0.16, 1.7],
    [-2.6, 9, 0.35, 2.6],
    [19.4, 11, 0.35, 2.4],
    [3, 16.5, 2.8, 0.3],
    [14, 16.5, 2.4, 0.3],
    [6, 11.4, 1, 0.14],
  ])
    blot(m, [CANOPY.x + x, HIGH.litter, FRONT + z], [wide, deep], NEEDLES, {
      ...{ seed: x + z, whole: 0.4, worn: [0.25, 1], sides: 12 },
    })
  for (let i = 0; i < 300; i += 1) {
    const [a, b] = [mess(i + 11), mess(i + 611)]
    const isEdge = i % 3 === 1
    m.lying(
      [
        WEST + 0.2 + (isEdge ? a ** 3 * 0.4 : a) * (EAST - WEST - 0.4),
        HIGH.litter + 0.004,
        FRONT + 0.15 + (i % 3 ? b : b ** 2 * 0.3) * (ROAD - FRONT - 0.3),
      ],
      [0.12 + mess(i + 9) * 0.12, 0.022],
      mixed(NEEDLES, 0x4f6a44, mess(i + 20)),
      mess(i + 30) * 4,
    )
  }
  for (let i = 0; i < 44; i += 1)
    leaf(
      m,
      [
        WEST + 0.3 + mess(i + 80) * (EAST - WEST - 0.6),
        i % 3 ? EDGE + mess(i + 95) * 14 : FRONT + 0.2 + mess(i) * 0.5,
      ],
      i,
    )
}

const weeds = (m: Mason) => {
  const spots = [
    ...[0.9, 3, 7.2, 9.3, 15.6, 16.6].map((x): Spot => [x, 0.17]),
    // In the seams, and where the asphalt ends
    ...Array.from({ length: 26 }, (_, i): Spot => {
      const by = mess(i + 71)
      return i % 2
        ? [mess(i + 3) * 22 - 2.6, 2.4 + by * 1.1]
        : [(i % 4 ? 19.5 : -2.8) + by * 0.3, 3.4 + mess(i + 13) * 13]
    }),
    ...[0.1, 2.5, 7.45, 12.4, 14.9].map((x): Spot => [x, 10.6]),
  ]
  spots.forEach(([x, z], own) => tuft(m, [CANOPY.x + x, FRONT + z], own + 40))
}

/** They fill up, throw things out of the window, and are gone. */
const people = (m: Mason) => {
  const at = (x: number, z: number, turn: number, make: () => void) =>
    m.at({ x: CANOPY.x + x, y: HIGH.litter + 0.003, z: FRONT + z, turn }, make)
  for (const [x, z, turn, color] of [
    [2.4, 2.3, 0.7, 0x2f6fae],
    [9.5, 9.7, 2.1, 0xb8443a],
    [14.8, 12.4, 1.2, 0x2f6fae],
  ])
    at(x, z, turn, () => paperCup(m, color))
  // What it came to, on strips that nobody took along
  for (let i = 0; i < 9; i += 1)
    at(3 + mess(i + 5) * 11, 4 + mess(i + 25) * 8, mess(i + 2) * 4, () => {
      m.lying([0, 0, 0], [0.07, 0.17 + mess(i) * 0.1], 0xd8d6cc)
      m.lying([0, 0.003, 0.02], [0.04, 0.012], 0x7c7c7c)
      m.lying([0, 0.003, -0.02], [0.045, 0.012], 0x7c7c7c)
    })
  // A rag, and a glove for each hand, from two pairs
  const rag = (x: number, z: number, color: number) =>
    at(x, z, x, () => {
      m.lying([0, 0, 0], [0.3, 0.22], color)
      m.lying([0.05, 0.006, 0.04], [0.2, 0.2], mixed(color, OIL, 0.3), 0.6)
      m.lying([-0.04, 0.011, 0.02], [0.14, 0.07], mixed(color, OIL, 0.6), 0.2)
    })
  rag(4.75, 6.4, 0x9a4a3e)
  rag(11.1, 8.8, 0x7a7466)
  for (const [x, z, turn] of [
    [4.4, 8.6, 0.5],
    [14.3, 1.7, 2.6],
  ])
    at(x, z, turn, () => {
      m.lying([0, 0, 0], [0.12, 0.13], 0xb89a5c)
      for (let i = 0; i < 4; i += 1)
        m.lying(
          [-0.045 + i * 0.03, 0.002, -0.1 - (i % 3 ? 0.015 : 0)],
          ...([[0.024, 0.09], 0xb89a5c, (i - 1.5) * -0.08] as const),
        )
      m.lying([0.08, 0.002, -0.01], [0.03, 0.09], 0xb89a5c, -0.8)
      m.lying([0, 0.004, 0.06], [0.125, 0.03], 0x6e3630)
    })
  // Tins of oil that were poured in on the spot, flat by now
  for (const [x, z, color] of [
    [3.9, 11.1, 0xc83a2c],
    [12.6, 10.9, 0x2f6fae],
    [16.6, 3, 0xd9a83c],
  ])
    at(x, z, x * 2, () =>
      m.with({ gloss: 0.8 }, () => {
        m.lying([0, 0.01, 0], [0.12, 0.17], color)
        m.post([0, 0, 0.1], 0.06, 0.02, 0xaab0b8, { sides: 9 })
        m.lying([0, 0.013, 0], [0.12, 0.05], 0xe2ddcc)
      }),
    )
  // Whoever is on for the night stands by the door, and smokes. By petrol.
  for (let i = 0; i < 15; i += 1)
    at(5.4 + mess(i + 2) * 0.7, 0.3 + mess(i + 44) * 0.6, mess(i) * 4, () => {
      m.lying([0, 0, 0], [0.05, 0.02], 0xe8dcc4)
      m.lying([0.035, 0, 0], [0.025, 0.02], 0xc08040)
    })
  // The lid of the tank under all this
  at(13.9, 4.1, 0, () =>
    m.with({ gloss: 0.5 }, () => {
      m.post([0, -0.02, 0], 0.36, 0.022, 0x54565c, { sides: 16 })
      m.post([0, 0.002, 0], 0.29, 0.006, 0x6a3a34, { sides: 16 })
      m.lying([0, 0.01, 0], [0.18, 0.04], PAINT.dark)
    }),
  )
}

export const layOnStationLot = ({ m }: Pick<Tools, "m">) => {
  concrete(m)
  asphalt(m)
  driven(m)
  paint(m)
  water(m)
  bellHose(m)
  stones(m)
  blownThere(m)
  weeds(m)
  people(m)
}

/** Its middle, for it to be drawn when that is near. */
export const STATION_LOT_AT = { x: (WEST + EAST) / 2, z: (FRONT + ROAD) / 2 }
