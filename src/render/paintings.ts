import type { BufferGeometry } from "three"
import {
  block,
  cover,
  cutout,
  varnished,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * The pictures on the walls, and what is painted on them.
 */

export const GILT = 0xd9a441

/** A board `depth` thick at this distance from the wall. */
export const board = (
  [west, east]: readonly [number, number],
  [bottom, top]: readonly [number, number],
  out: number,
  depth: number,
  color: number,
  edge = 0,
) =>
  block(
    { x: west, z: out, width: east - west, depth },
    bottom,
    top - bottom,
    color,
    edge,
  )

const round = (
  x: number,
  y: number,
  across: number,
  up: number,
  from = 0,
  to = 2 * Math.PI,
): Corner[] =>
  Array.from({ length: 17 }, (_, i) => {
    const turn = from + ((to - from) * i) / 16
    return [x + across * Math.cos(turn), y + up * Math.sin(turn)] as const
  })

/** How thick each layer of paint is, so that those on top are seen. */
const PAINT = 0.002

/** What a picture shows, in a frame from -1 to 1 both ways. */
type Painting = readonly Readonly<{
  color: number
  corners: readonly Corner[]
}>[]

const all: Corner[] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
/** Ground under a line through these, from left to right. */
const ground = (...line: Corner[]): Corner[] => [
  [-1, -1],
  [1, -1],
  ...line.toReversed(),
]

const LANDSCAPE: Painting = [
  { color: 0xf4d9a6, corners: all },
  { color: 0xfff3d0, corners: round(0.35, 0.35, 0.2, 0.26) },
  {
    color: 0x8fa9b5,
    corners: ground([-1, 0.1], [-0.55, 0.45], [-0.1, 0.05], [0.4, 0.3], [1, 0]),
  },
  {
    color: 0x7ba05b,
    corners: ground([-1, -0.15], [-0.3, 0.02], [0.3, -0.25], [1, -0.1]),
  },
  {
    color: 0x4c7a45,
    corners: ground([-1, -0.5], [-0.2, -0.65], [0.4, -0.4], [1, -0.55]),
  },
  { color: 0x2f5a3a, corners: round(-0.55, -0.05, 0.2, 0.42) },
  {
    color: 0xb8543f,
    corners: [
      [0.3, -0.45],
      [0.62, -0.45],
      [0.62, -0.18],
      [0.46, 0],
      [0.3, -0.18],
    ],
  },
]

/** Snow on the mountains, and a lake that shows them. */
const LAKE: Painting = [
  { color: 0xc9dfe6, corners: all },
  {
    color: 0x7f8fae,
    corners: ground([-1, 0.1], [-0.5, 0.7], [0, 0.15], [0.45, 0.85], [1, 0.1]),
  },
  {
    color: 0xfbf8f0,
    corners: [
      [-0.7, 0.46],
      [-0.5, 0.7],
      [-0.3, 0.48],
      [-0.48, 0.52],
    ],
  },
  {
    color: 0xfbf8f0,
    corners: [
      [0.24, 0.53],
      [0.45, 0.85],
      [0.68, 0.53],
      [0.46, 0.6],
    ],
  },
  { color: 0x4f8f9f, corners: ground([-1, -0.05], [1, -0.05]) },
  { color: 0x86b8bf, corners: round(0.35, -0.3, 0.42, 0.07) },
  {
    color: 0x2f5a3a,
    corners: ground([-1, -0.4], [-0.5, -0.55], [0.1, -0.8], [1, -0.75]),
  },
  {
    color: 0x264a33,
    corners: [
      [-0.95, -0.55],
      [-0.5, -0.55],
      [-0.72, 0.45],
    ],
  },
]

/** Trees in autumn, along a road. */
const AUTUMN: Painting = [
  { color: 0xf0e2c0, corners: all },
  {
    color: 0xc9a45c,
    corners: ground([-1, -0.05], [-0.2, 0.12], [0.5, -0.05], [1, 0.08]),
  },
  {
    color: 0xe8d2a0,
    corners: [
      [-0.35, -1],
      [0.35, -1],
      [0.16, 0],
      [0.08, 0],
    ],
  },
  ...(
    [
      [-0.68, 0xc8552f, 0.34, 0.5],
      [0.7, 0xd98a2e, 0.32, 0.46],
      [-0.2, 0xb8432f, 0.15, 0.24],
      [0.32, 0xe0a63a, 0.14, 0.22],
    ] as const
  ).flatMap(([x, color, wide, tall]) => [
    {
      color: 0x5b3a28,
      corners: [
        [x - 0.04, -0.4 + (0.5 - tall)],
        [x + 0.04, -0.4 + (0.5 - tall)],
        [x + 0.04, 0.3],
        [x - 0.04, 0.3],
      ] as Corner[],
    },
    { color, corners: round(x, 0.32, wide, tall) },
  ]),
]

const SEASCAPE: Painting = [
  { color: 0xbfdcea, corners: all },
  { color: 0xf8efdc, corners: round(-0.45, 0.6, 0.3, 0.16) },
  { color: 0x3f83a0, corners: ground([-1, -0.15], [1, -0.15]) },
  {
    color: 0x2f6a8a,
    corners: ground([-1, -0.6], [-0.4, -0.5], [0.3, -0.65], [1, -0.5]),
  },
  {
    color: 0xfdf8ec,
    corners: [
      [0.02, -0.12],
      [0.02, 0.75],
      [-0.42, -0.12],
    ],
  },
  {
    color: 0xe06a50,
    corners: [
      [0.1, -0.12],
      [0.5, -0.12],
      [0.1, 0.6],
    ],
  },
  {
    color: 0x6b3b26,
    corners: [
      [-0.5, -0.2],
      [-0.32, -0.42],
      [0.34, -0.42],
      [0.55, -0.2],
    ],
  },
]

/** The founder of the inn, with the moustache that its managers still have. */
const PORTRAIT: Painting = [
  { color: 0x4d6652, corners: all },
  { color: 0x6d8466, corners: round(0, 0.15, 0.75, 0.75) },
  {
    color: 0x2c3a5c,
    corners: [
      [-0.8, -1],
      [0.8, -1],
      [0.6, -0.45],
      [0.2, -0.25],
      [-0.2, -0.25],
      [-0.6, -0.45],
    ],
  },
  {
    color: 0xfdf8ee,
    corners: [
      [-0.14, -0.3],
      [0, -0.8],
      [0.14, -0.3],
    ],
  },
  { color: 0x5a4034, corners: round(0, 0.28, 0.42, 0.47) },
  { color: 0xf2c39b, corners: round(0, 0.15, 0.36, 0.42) },
  {
    color: 0x5a4034,
    corners: [
      [-0.3, -0.06],
      [0, 0.1],
      [0.3, -0.06],
      [0, 0],
    ],
  },
]

/** Who ran the inn after him: a lady with her hair up, and pearls. */
const LADY: Painting = [
  { color: 0x6b3f47, corners: all },
  { color: 0x8a5a5c, corners: round(0, 0.15, 0.75, 0.75) },
  {
    color: 0x2f6f73,
    corners: [
      [-0.75, -1],
      [0.75, -1],
      [0.52, -0.5],
      [0.18, -0.36],
      [-0.18, -0.36],
      [-0.52, -0.5],
    ],
  },
  { color: 0x8c4a25, corners: round(0, 0.74, 0.22, 0.19) },
  { color: 0x8c4a25, corners: round(0, 0.3, 0.45, 0.45) },
  {
    color: 0xf5cfae,
    corners: [
      [-0.12, -0.55],
      [0.12, -0.55],
      [0.12, 0],
      [-0.12, 0],
    ],
  },
  { color: 0xf5cfae, corners: round(0, 0.14, 0.33, 0.39) },
  { color: 0xc4484a, corners: round(0, -0.1, 0.09, 0.035) },
  { color: 0xfdf8ee, corners: round(0, -0.4, 0.17, 0.05) },
]

/** The cat of the inn, which sat for it, unlike any other cat. */
const CAT: Painting = [
  { color: 0x31506b, corners: all },
  { color: 0x4d718c, corners: round(0, 0.1, 0.78, 0.78) },
  { color: 0xd98a3c, corners: round(0, -0.85, 0.55, 0.62) },
  { color: 0xfbeedb, corners: round(0, -0.75, 0.25, 0.4) },
  ...[-1, 1].map((side) => ({
    color: 0xd98a3c,
    corners: [
      [side * 0.44, 0.2],
      [side * 0.4, 0.78],
      [side * 0.08, 0.45],
    ] as Corner[],
  })),
  { color: 0xd98a3c, corners: round(0, 0.12, 0.47, 0.42) },
  { color: 0xfbeedb, corners: round(0, -0.08, 0.22, 0.17) },
  { color: 0x241d22, corners: round(-0.2, 0.2, 0.075, 0.09) },
  { color: 0x241d22, corners: round(0.2, 0.2, 0.075, 0.09) },
  { color: 0xc4484a, corners: round(0, 0.02, 0.06, 0.045) },
]

/** The manager as players know them, but with a chin held higher. */
const MANAGER: Painting = [
  { color: 0x5b2a2e, corners: all },
  { color: 0x86444a, corners: round(0, 0.1, 0.85, 0.85) },
  {
    color: 0xb7302f,
    corners: [
      [-0.62, -1],
      [0.62, -1],
      [0.46, -0.52],
      [0, -0.36],
      [-0.46, -0.52],
    ],
  },
  ...[-0.62, -0.8].map((y) => ({
    color: 0xeab94e,
    corners: round(0, y, 0.05, 0.045),
  })),
  { color: 0x6fa6d6, corners: round(0, 0.12, 0.56, 0.52) },
  ...[-0.2, 0.2].flatMap((x) => [
    { color: 0xfdf8ee, corners: round(x, 0.14, 0.19, 0.2) },
    { color: 0x1c1a22, corners: round(x + 0.02, 0.16, 0.055, 0.065) },
  ]),
  { color: 0x6b2430, corners: round(0, -0.18, 0.13, 0.03) },
  {
    color: 0xb7302f,
    corners: [
      [-0.27, 0.58],
      [0.27, 0.58],
      [0.23, 0.82],
      [-0.23, 0.82],
    ],
  },
  { color: 0xeab94e, corners: round(0, 0.86, 0.06, 0.055) },
]

const MAP: Painting = [
  { color: 0xf0dcae, corners: all },
  {
    color: 0x8fbfce,
    corners: [
      [-1, 0.1],
      [-0.45, 0.3],
      [-0.1, 0.05],
      [0.35, 0.25],
      [1, -0.1],
      [1, 0.12],
      [0.35, 0.47],
      [-0.1, 0.27],
      [-0.45, 0.52],
      [-1, 0.32],
    ],
  },
  { color: 0xa9bf7a, corners: round(-0.45, -0.4, 0.32, 0.3) },
  { color: 0xa9bf7a, corners: round(0.55, 0.65, 0.28, 0.2) },
  {
    color: 0xb98a5a,
    corners: [
      [0.15, -1],
      [0.27, -1],
      [0.4, -0.35],
      [0.85, 0.02],
      [0.78, 0.1],
      [0.3, -0.28],
    ],
  },
  { color: 0xc0392f, corners: round(0.34, -0.3, 0.11, 0.13) },
]

type Frame = Readonly<{
  /** How tall it is for each tile across. */
  tall: number
  color: number
  isGilt: boolean
  mount: number
  /** Those of a room take turns. */
  paintings: readonly Painting[]
}>

export const FRAMES = {
  landscape: {
    ...{ tall: 0.74, color: GILT, isGilt: true, mount: 0.02 },
    paintings: [LANDSCAPE, LAKE, AUTUMN],
  },
  seascape: {
    ...{ tall: 0.8, color: 0x5a301d, isGilt: false, mount: 0.045 },
    paintings: [SEASCAPE],
  },
  portrait: {
    ...{ tall: 1.28, color: GILT, isGilt: true, mount: 0.015 },
    paintings: [PORTRAIT, LADY, CAT],
  },
  map: {
    ...{ tall: 0.8, color: 0x7b4528, isGilt: false, mount: 0.01 },
    paintings: [MAP],
  },
} satisfies Record<string, Frame>

/** That of the manager, which is as large as the wall lets it be. */
export const OF_MANAGER: Frame = {
  ...{ tall: 1.12, color: GILT, isGilt: true, mount: 0.02 },
  paintings: [MANAGER],
}

/** The middle of pictures, a little above people's eyes. */
export const EYES = 1.28
/** How far a picture goes up and down from there, at most. */
const HALF_HEIGHT = 0.33

export const picture = (
  width: number,
  frame: Frame,
  number: number,
  most = HALF_HEIGHT,
): BufferGeometry[] => {
  const { tall, color, isGilt, mount, paintings } = frame
  const painting = paintings[number % paintings.length]
  const half = width / 2
  const up = Math.min(half * tall, most)
  const wide = 0.045
  const finish = isGilt
    ? (shape: BufferGeometry) => cover(shape, "plain", 2.2)
    : varnished
  const [x, y] = [half - wide - mount, up - wide - mount]
  const sides = [
    [
      [-half, half],
      [up - wide, up],
    ],
    [
      [-half, half],
      [-up, wide - up],
    ],
    [
      [-half, wide - half],
      [-up, up],
    ],
    [
      [half - wide, half],
      [-up, up],
    ],
  ] as const
  return [
    ...sides.map(([across, [bottom, top]]) =>
      finish(
        board(across, [EYES + bottom, EYES + top], 0, 0.045, color, 0.014),
      ),
    ),
    board(
      [-half + wide, half - wide],
      [EYES - up + wide, EYES + up - wide],
      0,
      0.016,
      0xf6ecd6,
    ),
    ...painting.map(({ color: paintOf, corners }, layer) =>
      cover(
        cutout(
          corners.map(([right, rise]) => [right * x, EYES + rise * y]),
          0.016 + layer * PAINT,
          PAINT,
          paintOf,
        ),
        "plain",
        0.15,
      ),
    ),
  ]
}
