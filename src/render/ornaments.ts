import type { BufferGeometry } from "three"
import { CONFIG } from "@/src/sim/config"
import type { OnTop, RoomMap } from "@/src/sim/world"
import { isWithin } from "@/src/sim/reach"
import { flowers, pottedPlant } from "./foliage"
import { TOPS } from "./furniture"
import {
  BRASS,
  block,
  cover,
  glazed,
  join,
  polished,
  rod,
  spindle,
  surface,
  type Corner,
} from "./shapes"
import { toSpace, type SpacePoint } from "./space"

/*
 * Small things that stand on furniture. Each is built around the middle of
 * everything, and then put there.
 */

const ORIGIN = { x: 0, z: 0 }

/** A book that lies there, so thick, with its back to the south. */
const book = (
  [width, depth]: readonly [number, number],
  bottom: number,
  thick: number,
  color: number,
  turn: number,
) =>
  [
    ...[0, thick - 0.012].map((up) =>
      block(
        { x: -width / 2, z: -depth / 2, width, depth },
        bottom + up,
        0.012,
        color,
        0,
      ),
    ),
    block(
      { x: -width / 2, z: depth / 2 - 0.012, width, depth: 0.014 },
      bottom,
      thick,
      color,
      0,
    ),
    block(
      {
        x: 0.006 - width / 2,
        z: 0.01 - depth / 2,
        width: width - 0.016,
        depth: depth - 0.02,
      },
      bottom + 0.01,
      thick - 0.02,
      0xf6ead2,
      0,
    ),
  ].map((shape) => shape.rotateY(turn))

const books = () => [
  ...book([0.26, 0.19], 0, 0.055, 0x9c3f35, 0.1),
  ...book([0.23, 0.17], 0.055, 0.045, 0x2f6272, -0.22),
  ...book([0.19, 0.14], 0.1, 0.04, 0xd79b45, 0.3),
]

/** A suitcase with straps, and a round hat box beside it. */
const luggage = () => {
  const strap = (x: number) =>
    block(
      { x: x - 0.025, z: -0.195, width: 0.05, depth: 0.39 },
      0,
      0.205,
      0x5b3522,
      0.02,
    )
  const hatBox: readonly Corner[] = [
    [0, 0],
    [0.15, 0],
    [0.15, 0.14],
    [0.162, 0.14],
    [0.162, 0.185],
    [0, 0.19],
  ]
  return [
    cover(
      block(
        { x: -0.5, z: -0.18, width: 0.6, depth: 0.36 },
        0,
        0.195,
        0xc08a52,
        0.035,
      ),
      "plain",
      0.35,
    ),
    ...[-0.36, -0.04].map(strap),
    rod(
      [
        [-0.27, 0.1, 0.18],
        [-0.2, 0.11, 0.215],
        [-0.13, 0.1, 0.18],
      ],
      0.014,
      0x5b3522,
    ),
    spindle({ x: 0.36, z: 0 }, hatBox, 0x7fa9a3, 20),
    spindle(
      { x: 0.36, z: 0 },
      [
        [0.1515, 0.05],
        [0.1515, 0.08],
      ],
      0xf3dfb6,
      20,
    ),
  ]
}

/** How high the shade of a lamp on a desk starts and ends, and how wide it is. */
const SHADE = { bottom: 0.24, top: 0.44, radius: 0.16, topRadius: 0.105 }

const lamp = () => [
  polished(
    spindle(
      ORIGIN,
      [
        [0, 0],
        [0.09, 0],
        [0.095, 0.015],
        [0.06, 0.035],
        [0.022, 0.06],
        [0.035, 0.12],
        [0.018, 0.17],
        [0.018, SHADE.top + 0.02],
        [0.028, SHADE.top + 0.035],
        [0, SHADE.top + 0.06],
      ],
      BRASS,
      14,
    ),
  ),
]

/** What glows of it: a drum of cream cloth. */
const shade = () => {
  const { bottom, top, radius, topRadius } = SHADE
  return spindle(
    ORIGIN,
    [
      [radius - 0.012, bottom],
      [radius, bottom + 0.012],
      [topRadius, top - 0.01],
      [topRadius - 0.02, top],
      [0.02, top - 0.004],
    ],
    0xffffff,
    20,
  )
}

/** To ring for the manager with, and what guests should see first. */
const bell = () =>
  [
    cover(
      spindle(
        ORIGIN,
        [
          [0, 0],
          [0.1, 0],
          [0.1, 0.018],
          [0.085, 0.026],
        ],
        0x3a2018,
        18,
      ),
      "plain",
      0.6,
    ),
    polished(
      spindle(
        ORIGIN,
        [
          [0.092, 0.03],
          [0.088, 0.055],
          [0.066, 0.088],
          [0.03, 0.104],
          [0.014, 0.106],
          [0.014, 0.125],
          [0.026, 0.13],
          [0.022, 0.145],
          [0, 0.15],
        ],
        0xf6c95a,
        18,
      ),
    ),
  ].map((shape) => shape.scale(1.45, 1.45, 1.45))

/** The guest book, open, with names in it and a pen beside it. */
const register = () => {
  const turn = 0.12
  const page = (side: 1 | -1) =>
    surface(
      4,
      1,
      (u, v) => {
        const out = side === 1 ? u : 1 - u
        return [
          side * out * 0.17,
          0.022 + 0.022 * Math.sin(Math.PI * Math.min(1, out * 1.1 + 0.12)),
          0.12 - 0.24 * v,
        ]
      },
      0xfdf6e3,
    )
  const lines = [-1, 1].flatMap((side) =>
    [-0.07, -0.035, 0, 0.035, 0.07].map((z, i) =>
      block(
        {
          x: side * 0.09 - 0.05,
          z: z - 0.005,
          width: 0.1 - 0.02 * (i % 3),
          depth: 0.01,
        },
        0.0435,
        0.002,
        0x6d7f95,
        0,
      ),
    ),
  )
  return [
    block(
      { x: -0.185, z: -0.13, width: 0.37, depth: 0.26 },
      0,
      0.018,
      0x8e3a36,
      0,
    ),
    ...[page(-1), page(1), ...lines],
    cover(
      rod(
        [
          [0.05, 0.06, 0.04],
          [0.17, 0.085, -0.03],
        ],
        0.009,
        0x24303f,
        1,
      ),
      "plain",
      1,
    ),
  ].map((shape) => shape.rotateY(turn))
}

/** Bills and letters in a heap, with a pencil on them. */
const papers = () => [
  ...(
    [
      [-0.02, 0.01, 0.25, 0xf6ead2],
      [0.03, -0.02, -0.18, 0xdfe6ea],
      [-0.01, 0, 0.06, 0xfdf6e3],
    ] as const
  ).map(([x, z, turn, color], i) =>
    block(
      { x: -0.1, z: -0.135, width: 0.2, depth: 0.27 },
      0.006 * i,
      0.006,
      color,
      0,
    )
      .rotateY(turn)
      .translate(x, 0, z),
  ),
  ...[-0.08, -0.04, 0, 0.04].map((z, i) =>
    block(
      { x: -0.075, z, width: 0.14 - 0.03 * (i % 2), depth: 0.012 },
      0.0175,
      0.002,
      0x6d7f95,
      0,
    ).rotateY(0.06),
  ),
  rod(
    [
      [0.02, 0.026, 0.1],
      [0.12, 0.026, 0.01],
    ],
    0.009,
    0xe0a63f,
    1,
  ),
]

/** Letters to hand out, tied up, with a stamp on the top one. */
const post = () => {
  const letter = (bottom: number, turn: number, color: number) =>
    block(
      { x: -0.14, z: -0.095, width: 0.28, depth: 0.19 },
      ...([bottom, 0.016, color, 0] as const),
    ).rotateY(turn)
  const on = (
    [x, z, width, depth]: readonly [number, number, number, number],
    color: number,
  ) => block({ x, z, width, depth }, ...([0.048, 0.003, color, 0] as const))
  return [
    letter(0, 0.14, 0xe9d3b0),
    letter(0.016, -0.1, 0xcfdde6),
    letter(0.032, 0.02, 0xfaf1dc),
    on([0.075, -0.08, 0.05, 0.06], 0xb5463c),
    on([-0.1, 0.015, 0.13, 0.016], 0x6d7f95),
    on([-0.1, 0.045, 0.1, 0.016], 0x6d7f95),
  ].map((shape) => shape.rotateY(-0.12))
}

/** Two of them, folded: one lies half under the other. */
const newspapers = () => {
  const paper = (bottom: number) => {
    const print = (
      [x, z, width, depth]: readonly [number, number, number, number],
      color: number,
    ) =>
      block(
        { x, z, width, depth },
        ...([bottom + 0.018, 0.002, color, 0] as const),
      )
    return [
      block(
        { x: -0.14, z: -0.19, width: 0.28, depth: 0.38 },
        ...([bottom, 0.018, 0xf1eadb, 0] as const),
      ),
      // Its name, a picture, and words in two columns
      print([-0.11, -0.165, 0.22, 0.045], 0x3d3a3a),
      print([-0.11, -0.095, 0.105, 0.11], 0x8d9296),
      ...[-0.09, -0.045, 0, 0.045, 0.09, 0.135].map((z, i) =>
        print([i < 3 ? 0.015 : -0.11, z, i < 3 ? 0.095 : 0.2, 0.018], 0xa9a49a),
      ),
    ]
  }
  return [
    ...paper(0).map((shape) => shape.rotateY(0.5).translate(0.05, 0, -0.03)),
    ...paper(0.02).map((shape) => shape.rotateY(-0.12)),
  ]
}

/** Of cocoa, half drunk. */
const mug = () => [
  glazed(
    spindle(
      ORIGIN,
      [
        [0, 0],
        [0.046, 0],
        [0.052, 0.012],
        [0.052, 0.1],
        [0.042, 0.1],
        [0.042, 0.072],
      ],
      0x3b5a94,
      14,
    ),
  ),
  spindle(
    ORIGIN,
    [
      [0.043, 0.074],
      [0, 0.075],
    ],
    0x5a3420,
    14,
  ),
  glazed(
    rod(
      [
        [0.045, 0.082, 0.01],
        [0.085, 0.07, 0.02],
        [0.085, 0.035, 0.02],
        [0.045, 0.024, 0.01],
      ],
      0.009,
      0x3b5a94,
      8,
    ),
  ),
]

/** A phone on its back, with its top to the north, turned to the bed a little. */
const PHONE = { width: 0.15, depth: 0.27, height: 0.022, turn: 0.2 }

/** Its glass this far in from its edges. */
const glass = (edge: number, bottom: number, height: number, color: number) => {
  const { width, depth, turn } = PHONE
  return block(
    {
      ...{ x: edge - width / 2, z: edge - depth / 2 },
      ...{ width: width - 2 * edge, depth: depth - 2 * edge },
    },
    ...([bottom, height, color, 0] as const),
  ).rotateY(turn)
}

const phone = () => {
  const { width, depth, height, turn } = PHONE
  return [
    cover(
      block(
        { x: -width / 2, z: -depth / 2, width, depth },
        ...([0, height, 0x2a303b, 0.01] as const),
      ).rotateY(turn),
      ...(["plain", 0.4] as const),
    ),
    glazed(glass(0.012, height - 0.002, 0.004, 0x0d1118)),
  ]
}

const MAKERS: Readonly<
  Record<OnTop["kind"], (seed: number) => BufferGeometry[]>
> = {
  ...{ books, case: luggage, lamp, bell, register, papers, mug, phone },
  ...{ post, newspapers },
  flowers: (seed) => flowers(ORIGIN, 0, 0.62, undefined, seed),
  fern: (seed) => pottedPlant(ORIGIN, 0, 0.6, undefined, seed),
}

const heightUnder = (room: RoomMap, spot: OnTop) => {
  const under = [...room.furniture, ...room.scenery.standing].find((piece) =>
    isWithin(spot, piece),
  )
  return (TOPS as Partial<Record<string, number>>)[under?.kind ?? ""] ?? 0
}

const put = (shape: BufferGeometry, room: RoomMap, piece: OnTop) =>
  shape.translate(
    piece.x / CONFIG.unitsPerTile,
    heightUnder(room, piece),
    piece.y / CONFIG.unitsPerTile,
  )

export const ornamentShapes = (room: RoomMap): BufferGeometry[] =>
  room.scenery.onTop.flatMap((piece) =>
    MAKERS[piece.kind](piece.x).map((shape) => put(shape, room, piece)),
  )

/** What shines by itself on furniture, like the bulbs of lamps on the walls. */
export const glowingShapes = (room: RoomMap): BufferGeometry[] =>
  room.scenery.onTop
    .filter(({ kind }) => kind === "lamp")
    .map((piece) => put(shade(), room, piece))

/** The middle of the light of each small lamp. */
export const smallLampSpots = (room: RoomMap): SpacePoint[] =>
  room.scenery.onTop
    .filter(({ kind }) => kind === "lamp")
    .map((piece) => {
      const up = (SHADE.bottom + SHADE.top) / 2
      return toSpace(piece, heightUnder(room, piece) + up)
    })

/**
 * A phone and its lit screen to hold in a hand: from its middle, upright, and
 * with the screen ahead.
 */
export const phoneInHand = () => {
  const { height, turn } = PHONE
  const upright = (shape: BufferGeometry) =>
    shape
      .rotateY(-turn)
      .translate(0, -height / 2, 0)
      .rotateX(Math.PI / 2)
  return {
    phone: upright(join(phone())),
    screen: upright(glass(0.016, height + 0.001, 0.003, 0xffffff)),
  }
}

const LAPTOP = { deep: 0.27, wide: 0.4, thick: 0.02, high: 0.26 }

/** A shut one, upright and from its middle, with its long sides ahead. */
export const shutLaptop = () => {
  const { deep, wide, thick } = LAPTOP
  const half = (x: number) =>
    cover(
      block(
        { x, z: -wide / 2, width: thick - 0.003, depth: wide },
        ...([-deep / 2, deep, 0xb9bec6, 0.006] as const),
      ),
      ...(["plain", 0.4] as const),
    )
  return join([half(-thick), half(0.003)])
}

/** A red notebook, held as a shut laptop is, with its pages between the covers. */
export const notebook = () => {
  const { deep, wide } = { deep: 0.22, wide: 0.3 }
  const half = (x: number, width: number, inset: number, color: number) =>
    cover(
      block(
        { x, z: inset - wide / 2, width, depth: wide - 2 * inset },
        ...([inset - deep / 2, deep - 2 * inset, color, 0] as const),
      ),
      ...(["plain", 0.6] as const),
    )
  return join([
    half(-0.02, 0.006, 0, 0xc2352b),
    half(-0.014, 0.028, 0.008, 0xf4ecd8),
    half(0.014, 0.006, 0, 0xc2352b),
  ])
}

/**
 * A laptop, open towards the east, and its lit screen: from the middle of its
 * underside.
 */
export const openLaptop = () => {
  const { deep, wide, thick, high } = LAPTOP
  const flat = (inset: number) => ({
    ...{ x: inset - deep / 2, z: inset - wide / 2 },
    ...{ width: deep - 2 * inset, depth: wide - 2 * inset },
  })
  const matt = (shape: BufferGeometry) =>
    cover(shape, ...(["plain", 0.4] as const))
  /** Upright on the west edge, and leant back. */
  const lid = (shape: BufferGeometry) =>
    shape.rotateZ(0.28).translate(-deep / 2, thick, 0)
  const upright = (inset: number, ahead: number, deepness: number) => ({
    ...{ x: ahead, z: inset - wide / 2 },
    ...{ width: deepness, depth: wide - 2 * inset },
  })
  return {
    laptop: join([
      matt(block(flat(0), 0, thick, 0xb9bec6, 0.006)),
      matt(
        block(
          { ...flat(0.03), width: deep * 0.5 },
          ...([thick, 0.003, 0x2a303b, 0] as const),
        ),
      ),
      lid(matt(block(upright(0, -0.014, 0.014), 0, high, 0xb9bec6, 0.004))),
      lid(matt(block(upright(0.01, 0, 0.002), 0.01, high - 0.02, 0x0d1118, 0))),
    ]),
    screen: lid(
      block(upright(0.022, 0.002, 0.002), 0.024, high - 0.046, 0xffffff, 0),
    ),
  }
}

/** The screens of phones, for when they are on: just over their dark glass. */
export const screenShapes = (room: RoomMap): BufferGeometry[] =>
  room.scenery.onTop
    .filter(({ kind }) => kind === "phone")
    .map((piece) =>
      put(glass(0.016, PHONE.height + 0.001, 0.003, 0xffffff), room, piece),
    )
