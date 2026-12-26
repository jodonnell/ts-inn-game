import type { BufferGeometry } from "three"
import {
  ball,
  block,
  cover,
  flat,
  glazed,
  polished,
  rod,
  spindle,
  surface,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * The small things that guests leave on the floor: rubbish, and what they forgot.
 * Each lies around the middle of everything, and is larger than life, in colours
 * that are nowhere on the floor, to be told from it and from one another at night.
 */

const ORIGIN = { x: 0, z: 0 }
const PAPER = 0xf4efe2
const INK = 0x4a4a52

/** One sheet of a newspaper, thrown down: two pages with a fold between them. */
const sheet = (width: number, depth: number, height: number, seed: number) =>
  surface(
    20,
    14,
    (u, v) => {
      const across = 2 * u - 1
      const rumpled =
        0.5 +
        0.3 * Math.sin(7 * u + 3 * v + seed) +
        0.2 * Math.sin(11 * v - 4 * u + 2 * seed)
      // Up from the fold and down again to each side, with corners that curl
      const page = Math.sin(Math.PI * Math.abs(across)) ** 0.8
      return [
        (width / 2) * across,
        height * (0.12 + 0.55 * page * rumpled + 0.3 * across ** 8 * v),
        depth * (0.5 - v) + 0.02 * Math.sin(5 * u + seed),
      ]
    },
    (u, v) => {
      const [column, row] = [Math.floor(u * 20), Math.floor((1 - v) * 14)]
      const isEdge = [0, 9, 10, 19].includes(column) || row === 0 || row === 13
      if (isEdge) return PAPER
      // A headline over a picture on the right, and else columns of print
      if (row === 1 && column > 10) return INK
      if (column > 10 && column < 15 && row > 2 && row < 7) return 0x8fa3ad
      return row % 2 === 0 && column % 5 !== 4 ? 0xb9b6ae : PAPER
    },
  )

const newspaper = () => [
  sheet(0.74, 0.5, 0.12, 1).rotateY(0.1),
  sheet(0.42, 0.44, 0.1, 4).rotateY(-0.5).translate(0.1, 0.07, 0.02),
]

/** An empty one, dented, on its side. */
const tin = () => {
  const [half, wide] = [0.29, 0.135]
  const turned = (profile: readonly Corner[], color: number) =>
    spindle(ORIGIN, profile, color, 18)
  const metal = 0xdfe5e8
  return [
    glazed(
      turned(
        [
          [wide, -half + 0.04],
          [wide, -0.06],
          [wide * 0.86, 0.02],
          [wide, 0.1],
          [wide, half - 0.04],
        ],
        0xe8402c,
      ),
    ),
    // A white band round it
    glazed(
      turned(
        [
          [wide + 0.003, 0.11],
          [wide + 0.003, 0.19],
        ],
        0xffffff,
      ),
    ),
    polished(
      turned(
        [
          [0, -half],
          [wide * 0.8, -half],
          [wide, -half + 0.04],
        ],
        metal,
      ),
    ),
    polished(
      turned(
        [
          [wide, half - 0.04],
          [wide * 0.82, half],
          [wide * 0.76, half - 0.012],
          [0, half - 0.012],
        ],
        metal,
      ),
    ),
    // The hole one drinks from
    flat(
      Array.from({ length: 10 }, (_, i): Corner => [
        0.045 * Math.cos((i * Math.PI) / 5),
        0.055 + 0.035 * Math.sin((i * Math.PI) / 5),
      ]),
      half - 0.008,
      0x22262a,
    ),
  ].map((shape) =>
    shape
      .rotateZ(-Math.PI / 2)
      .rotateY(-0.25)
      .translate(0, wide + 0.003, 0),
  )
}

/** A crackling packet, torn open, with the last few crisps beside it. */
const crisps = () => {
  const [width, depth] = [0.54, 0.5]
  const packet = surface(
    22,
    12,
    (u, v) => {
      const [along, across] = [2 * u - 1, 2 * v - 1]
      const puffed = (1 - along ** 6) * (1 - Math.abs(across) ** 3)
      const crinkle =
        0.012 * Math.sin(17 * u + 5 * v) + 0.01 * Math.sin(13 * v - 9 * u)
      return [
        (width / 2) * along * (1 - 0.06 * across ** 2),
        0.012 + (0.13 + crinkle) * puffed,
        (-depth / 2) * across * (0.88 + 0.12 * along ** 4),
      ]
    },
    (u, v) => {
      // Silver where it was sealed, and a pale badge in its middle
      if (u < 0.09 || u > 0.91) return 0xe3e6e4
      return Math.hypot((u - 0.52) * 1.4, v - 0.5) < 0.24 ? 0xffe14f : 0x3fa4ff
    },
  )
  const crisp = (x: number, z: number, turn: number) =>
    ball(ORIGIN, 0, 0.055, 0xf6c64a, 0.22)
      .scale(1, 1, 0.75)
      .rotateX(0.25)
      .rotateY(turn)
      .translate(x, 0.022, z)
  return [
    cover(packet, "plain", 0.9).rotateY(0.2).translate(-0.03, 0, -0.01),
    crisp(0.27, -0.13, 0.4),
    crisp(0.29, 0.05, 1.4),
    crisp(0.22, 0.2, 2.4),
    crisp(0.1, 0.23, 0.1),
  ]
}

/** A paper box of noodles, not quite empty, with its two sticks. */
const takeaway = () => {
  const white = 0xfffaf0
  const box = spindle(
    ORIGIN,
    [
      [0.17, 0],
      [0.235, 0.22],
      [0.222, 0.22],
      [0.16, 0.03],
      [0, 0.03],
    ],
    white,
    4,
  ).rotateY(Math.PI / 4)
  // Flat sides, not round ones
  box.computeVertexNormals()
  const flap = (turn: number) =>
    block(
      { x: -0.13, z: 0, width: 0.26, depth: 0.1 },
      ...([-0.005, 0.01, white, 0] as const),
    )
      .rotateX(-0.25)
      .translate(0, 0.215, 0.165)
      .rotateY(turn)
  /** On its side, which leans out. */
  const badge = (turn: number) =>
    spindle(
      ORIGIN,
      [
        [0.055, 0],
        [0.055, 0.006],
        [0, 0.006],
      ],
      0xd8392f,
      14,
    )
      .rotateX(Math.PI / 2 + 0.2)
      .translate(0, 0.11, 0.144)
      .rotateY(turn)
  const stick = (from: number, to: number) =>
    rod(
      [
        [-0.3, 0.02, from],
        [0.32, 0.03, to],
      ],
      ...([0.014, 0xe2503a, 1] as const),
    )
  return [
    ...[
      box,
      ball(ORIGIN, 0.13, 0.14, 0xf0c25a, 0.45),
      ...[0, 1, 2, 3].map((side) => flap((side * Math.PI) / 2)),
      ...[badge(0), badge(Math.PI / 2)],
      // A noodle over its rim
      rod(
        [
          [0.05, 0.19, 0.08],
          [0.12, 0.24, 0.12],
          [0.2, 0.2, 0.16],
          [0.23, 0.06, 0.18],
        ],
        ...([0.014, 0xf0c25a, 12] as const),
      ),
    ].map((shape) => shape.rotateY(0.3).translate(-0.03, 0, -0.06)),
    stick(0.24, 0.2),
    stick(0.31, 0.26),
  ]
}

/** One of a pair, with its lace undone. */
const shoe = () => {
  const [length, sole] = [0.66, 0.04]
  /** How wide and how high it is, so far from its heel to its toe. */
  const widthAt = (at: number) =>
    0.125 + 0.05 * Math.sin(Math.PI * Math.min(1, at * 1.15)) + 0.02 * at
  const heightAt = (at: number) =>
    at < 0.42 ? 0.2 - 0.02 * at : 0.19 - 0.11 * ((at - 0.42) / 0.58) ** 0.7
  const ended = (at: number) => (1 - (2 * at - 1) ** 8) ** 0.5
  const upper = surface(
    22,
    16,
    (u, v) => {
      // Over it from its near side to its far one
      const turn = Math.PI * (1 - v)
      const wide = widthAt(u) * ended(u)
      return [
        length * (u - 0.5),
        sole + heightAt(u) * Math.max(0, Math.sin(turn)) ** 0.7 * ended(u),
        -wide * Math.cos(turn),
      ]
    },
    (u, v) => {
      const fromTop = Math.abs(v - 0.5)
      // The dark of its inside, its tongue, and a cap on its toe
      if (u > 0.08 && u < 0.4 && fromTop < 0.17) return 0x27414f
      if (u >= 0.4 && u < 0.62 && fromTop < 0.1) return 0xfff6e4
      return u > 0.82 ? 0xfffaf0 : 0x5cb8ff
    },
  )
  const outline = Array.from({ length: 24 }, (_, i): Corner => {
    const at = i < 12 ? i / 11 : (23 - i) / 11
    const wide = (widthAt(at) + 0.012) * Math.max(0.35, ended(at))
    return [(length + 0.03) * (at - 0.5), i < 12 ? wide : -wide]
  })
  const lace = (at: number) =>
    rod(
      [
        [at, 0.2 - 0.35 * Math.max(0, at), -0.07],
        [at + 0.015, 0.245 - 0.45 * Math.max(0, at), 0],
        [at, 0.2 - 0.35 * Math.max(0, at), 0.07],
      ],
      ...([0.011, 0xffffff, 6] as const),
    )
  return [
    cover(upper, "plain", 0.7),
    // What it stands on, seen all round it
    ...[0, 0.02, sole].map((height) => flat(outline, height, 0xfaf0dc)),
    ...outline.slice(1).map((corner, i) => {
      const [[x, z], [nextX, nextZ]] = [outline[i], corner]
      return rod(
        [
          [x, sole / 2, z],
          [nextX, sole / 2, nextZ],
        ],
        ...([sole / 2, 0xfaf0dc, 1] as const),
      )
    }),
    ...[-0.03, 0.02, 0.07].map(lace),
    // Its end, on the floor
    rod(
      [
        [0.07, 0.17, 0.07],
        [0.1, 0.06, 0.16],
        [0.18, 0.012, 0.18],
        [0.25, 0.012, 0.15],
      ],
      ...([0.011, 0xffffff, 12] as const),
    ),
  ].map((shape) => shape.rotateY(0.1).translate(0, 0, -0.01))
}

/** A striped one, as it came off a foot. */
const sock = () => {
  /** Its middle from its cuff round its heel to its toe, and how wide it is. */
  const along = (at: number): readonly [number, number, number] => {
    const bend = Math.min(1, Math.max(0, (at - 0.4) / 0.25))
    const leg = Math.min(at, 0.5) / 0.5
    const foot = Math.max(0, at - 0.5) / 0.5
    return [
      -0.25 + 0.32 * leg + 0.225 * foot,
      -0.13 + 0.1 * bend ** 2 + 0.24 * foot ** 0.9,
      0.098 + 0.03 * Math.exp(-(((at - 0.5) / 0.1) ** 2)),
    ]
  }
  return [
    surface(
      16,
      30,
      (u, v) => {
        const [x, z, wide] = along(v)
        const [aheadX, aheadZ] = along(Math.min(1, v + 0.02))
        const [backX, backZ] = along(Math.max(0, v - 0.02))
        const way = Math.atan2(aheadZ - backZ, aheadX - backX)
        const closed = Math.sqrt(1 - Math.max(0, (v - 0.86) / 0.14) ** 2)
        const turn = 2 * Math.PI * u
        const side = wide * closed * Math.cos(turn)
        const wrinkled = 1 + 0.12 * Math.sin(26 * v) * (v < 0.5 ? 1 : 0.4)
        return [
          x + side * Math.sin(way),
          0.004 + 0.06 * wrinkled * (1 - Math.sin(turn) * closed),
          z - side * Math.cos(way),
        ]
      },
      (_, v) => {
        if (v > 0.86 || (v > 0.44 && v < 0.56)) return 0xe8b23c
        return v < 0.1 || Math.floor(v * 15) % 2 === 0 ? 0x2f9c95 : 0xfff6e2
      },
    ),
  ]
}

/** Put down open with its pages to the floor, to go on from there. */
const book = () => {
  const [wide, deep, lean] = [0.33, 0.44, 0.34]
  const half = (way: 1 | -1) => {
    const at = way === 1 ? 0 : -wide
    const side = (
      [from, width]: readonly [number, number],
      [bottom, height]: readonly [number, number],
      less: number,
      color: number,
    ) =>
      block(
        { x: from, z: -deep / 2 + less, width, depth: deep - 2 * less },
        ...([bottom, height, color, 0] as const),
      )
    return [
      side([at, wide], [0, 0.018], 0, 0x7b3fa0),
      side(
        [way === 1 ? 0.01 : -wide + 0.025, wide - 0.035],
        [-0.045, 0.045],
        0.02,
        PAPER,
      ),
      // A gold frame on its cover
      side(
        [way === 1 ? 0.05 : -wide + 0.05, wide - 0.1],
        [0.018, 0.003],
        0.05,
        0xf0c04c,
      ),
      side(
        [way === 1 ? 0.07 : -wide + 0.07, wide - 0.14],
        [0.018, 0.005],
        0.07,
        0x8d4db4,
      ),
    ].map((shape) => shape.rotateZ(-way * lean))
  }
  return [...half(1), ...half(-1)].map((shape) =>
    shape.rotateY(0.18).translate(0, 0.155, 0),
  )
}

/** A pack that was dropped, with some of its cards out of it. */
const cards = () => {
  const [width, depth] = [0.17, 0.24]
  const card = (
    [x, z, turn]: readonly [number, number, number],
    layer: number,
    color: number | null,
  ) => {
    const at = 0.004 + layer * 0.007
    const face = block(
      { x: -width / 2, z: -depth / 2, width, depth },
      ...([at, 0.006, 0xfffdf6, 0] as const),
    )
    const back = block(
      {
        ...{ x: -width / 2 + 0.018, z: -depth / 2 + 0.018 },
        ...{ width: width - 0.036, depth: depth - 0.036 },
      },
      ...([at + 0.006, 0.001, 0x2f62b5, 0] as const),
    )
    const pip = (px: number, pz: number, size: number) =>
      flat(
        [
          [px, pz - 1.3 * size],
          [px + size, pz],
          [px, pz + 1.3 * size],
          [px - size, pz],
        ],
        ...([at + 0.008, color ?? 0] as const),
      )
    const front = [
      pip(0, 0, 0.04),
      pip(-0.055, -0.085, 0.014),
      pip(0.055, 0.085, 0.014),
    ]
    return [face, ...(color === null ? [back] : front)].map((shape) =>
      shape.rotateY(turn).translate(x, 0, z),
    )
  }
  const [red, black] = [0xd3322c, 0x24242a]
  const pack = [
    block(
      { x: -0.11, z: -0.14, width: 0.22, depth: 0.28 },
      ...([0.004, 0.11, 0xc9302f, 0.012] as const),
    ),
    block(
      { x: -0.07, z: -0.09, width: 0.14, depth: 0.18 },
      ...([0.114, 0.003, 0xfff3d0, 0] as const),
    ),
  ].map((shape) => shape.rotateY(0.5).translate(-0.25, 0, -0.1))
  return [
    ...pack,
    ...card([0.0, -0.13, 0.4], 0, red),
    ...card([0.12, -0.02, -0.3], 1, null),
    ...card([-0.03, 0.09, 1.2], 1, black),
    ...card([0.27, -0.13, 0.9], 0, black),
    ...card([0.3, 0.12, -0.7], 0, red),
    ...card([0.12, 0.17, 0.15], 2, null),
    ...card([-0.23, 0.17, -0.5], 0, red),
  ]
}

export const LEFTOVERS = {
  ...{ newspaper, tin, crisps, takeaway },
  ...{ shoe, sock, book, cards },
} satisfies Record<string, () => BufferGeometry[]>
