import { randomFrom } from "@/src/sim/random"
import { RingGeometry, type BufferGeometry } from "three"
import { CONFIG } from "@/src/sim/config"
import type { Floor, Hanging, RoomMap } from "@/src/sim/world"
import { clockFace } from "./clocks"
import type { Condition } from "./condition"
import { faded } from "./wear"
import {
  BRASS,
  block,
  cover,
  cutout,
  glazed,
  paint,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  type Corner,
  type Corner3,
} from "./shapes"
import { jacket, noticeboard, shelf } from "./managerThings"
import { shade } from "./bodies"
import { toiletries } from "./supplies"
import { GLASS, putOnWall } from "./wallThings"

/*
 * What hangs on walls, only to be looked at. Each is built as if on a wall that
 * faces south, around the middle of it on the floor, and lies flat against it.
 */

const GILT = 0xd9a441

type Room = Floor["kind"]

/** A board `depth` thick at this distance from the wall. */
const board = (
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

const FRAMES = {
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

/** The middle of pictures, a little above people's eyes. */
const EYES = 1.28

const picture = (
  width: number,
  frame: Frame,
  number: number,
): BufferGeometry[] => {
  const { tall, color, isGilt, mount, paintings } = frame
  const painting = paintings[number % paintings.length]
  const half = width / 2
  const up = Math.min(half * tall, 0.33)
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

/** Tall and round at its ends, in a gilt ring. */
const mirror = (width: number) => {
  const [half, up, middle] = [width / 2, 0.3, 1.2]
  const ring = (from: number, to: number, out: number, color: number) =>
    paint(
      new RingGeometry(from, to, 32)
        .scale(half, up, 1)
        .translate(0, middle, out),
      color,
    )
  const frame = surface(
    32,
    4,
    (u, v) => {
      const turn = u * 2 * Math.PI
      const out = 1 - 0.2 * v
      return [
        out * half * Math.cos(turn),
        middle + out * up * Math.sin(turn),
        0.012 + 0.035 * Math.sin(Math.PI * v),
      ]
    },
    GILT,
  )
  const streak = (from: number, wide: number): Corner[] => [
    [from * half, middle - 0.45 * up],
    [(from + wide) * half, middle - 0.45 * up],
    [(from + wide + 0.42) * half, middle + 0.5 * up],
    [(from + 0.42) * half, middle + 0.5 * up],
  ]
  return [
    cover(frame, "plain", 2.2),
    glazed(ring(0, 0.84, 0.014, 0x9fbcc9)),
    ...[streak(-0.5, 0.2), streak(-0.2, 0.08)].map((corners) =>
      glazed(cutout(corners, 0.0145, 0.0005, 0xd3e4ea)),
    ),
  ]
}

/** With gold along their hems, and around them where they are held back. */
const BURGUNDY = [0x7d2634, 0xd9a24a] as const

const CURTAINS: Readonly<
  Record<Room, readonly [cloth: number, lining: number]>
> = {
  hallway: BURGUNDY,
  bedroom: BURGUNDY,
  bathroom: [0xf3ead3, 0x8c9457],
  manager: [0x59622f, 0xd9a24a],
  lobby: BURGUNDY,
  // It has no windows: as the lobby's, if it ever has
  street: BURGUNDY,
}

/** How far curtains hang from the wall, to clear the sill of a window. */
const HANG = 0.13

/** A brass rod with a ball at each end. */
const pole = (half: number, top: number) => [
  polished(
    rod(
      [
        [-half + 0.03, top, HANG],
        [half - 0.03, top, HANG],
      ],
      0.016,
      BRASS,
      1,
    ),
  ),
  ...[-1, 1].map((side) =>
    polished(
      spindle(
        { x: side * (half - 0.032), z: HANG },
        [
          [0.004, top - 0.03],
          [0.03, top],
          [0.004, top + 0.03],
        ],
        BRASS,
        8,
      ),
    ),
  ),
]

/** The colour of cloth in its folds: darker in the hollows, from -1 to 1. */
const inFolds = (cloth: number, fold: number) =>
  fold < -0.25 ? shade(cloth, 0.74) : cloth

/** Two curtains on a brass rod, each held back by a band. */
const curtains = (
  width: number,
  glass: number,
  sill: number,
  [cloth, trim]: readonly [number, number],
) => {
  const half = width / 2
  const top = Math.min(sill + GLASS.height + 0.06, 1.865)
  const bottom = Math.max(0.5, sill - 0.24)
  const wide = half - glass / 2 + Math.min(0.14, 0.08 * glass)
  const tie = 0.42
  const folds = Math.max(3, Math.round(wide / 0.075))
  const drape = (side: 1 | -1) => {
    const at = (u: number, v: number, lift = 0) => {
      // Full at the rod, narrow at the band, and half as full below it
      const share =
        v > tie
          ? 0.42 + 0.58 * ((v - tie) / (1 - tie)) ** 0.8
          : 0.42 + 0.3 * ((tie - v) / tie) ** 0.7
      const along = side === 1 ? 1 - u : u
      const x = half - 0.02 - along * wide * share
      const fold = Math.sin(along * folds * 2 * Math.PI)
      const deep = 0.034 * Math.min(1, share * 1.3)
      return [
        side * x,
        bottom + v * (top - bottom),
        HANG + deep * fold + lift,
      ] as const
    }
    const bandAt = bottom + tie * (top - bottom)
    return [
      cover(
        surface(
          folds * 6,
          9,
          (u, v) => at(u, v),
          (u) =>
            inFolds(
              cloth,
              Math.sin((side === 1 ? 1 - u : u) * folds * 2 * Math.PI),
            ),
        ),
        "plain",
        0.12,
      ),
      // The hem, and the band that holds it back
      surface(folds * 6, 1, (u, v) => at(u, 0.02 + 0.05 * v, 0.003), trim),
      surface(
        8,
        1,
        (u, v) => {
          const [x, , z] = at(u, tie)
          return [
            x,
            bandAt - 0.025 + 0.05 * v + 0.03 * u * side,
            Math.max(z, HANG) + 0.02,
          ]
        },
        trim,
      ),
    ]
  }
  return [...drape(-1), ...drape(1), ...pole(half, top)]
}

/** A short gathered curtain along the top of a window, in three swags. */
const valance = (
  width: number,
  sill: number,
  [cloth, trim]: readonly [number, number],
) => {
  const wide = width - 0.08
  const top = sill + GLASS.height + 0.16
  const swags = 3
  const at = (u: number, v: number, lift = 0): Corner3 => {
    const drop = 0.1 + 0.07 * Math.abs(Math.sin(u * swags * Math.PI)) ** 0.7
    return [
      (u - 0.5) * wide,
      top - drop * (1 - v),
      HANG + 0.016 * Math.sin(u * 22 * 2 * Math.PI) * (1.2 - v) + lift,
    ]
  }
  return [
    cover(
      surface(
        88,
        2,
        (u, v) => at(u, v),
        (u) => inFolds(cloth, Math.sin(u * 22 * 2 * Math.PI)),
      ),
      "plain",
      0.12,
    ),
    surface(88, 1, (u, v) => at(u, 0.16 * v, 0.003), trim),
    ...pole(width / 2, top),
  ]
}

/** A row of hooks, with a coat, a scarf and a hat. */
const hooks = (width: number) => {
  const half = width / 2
  const line = 1.5
  const at = [-0.36, -0.12, 0.12, 0.36].map((share) => share * width)
  const coat = surface(
    14,
    8,
    (u, v) => {
      const across = 2 * u - 1
      // Sloping shoulders, and wider towards its hem
      const wide = 0.05 + 0.1 * Math.min(1, (1 - v) * 7) + 0.04 * (1 - v)
      const slope = 0.1 * Math.abs(across) * v ** 6
      const fold = 0.014 * Math.cos(across * 9) * (1 - v)
      return [
        at[0] + 0.085 + across * wide,
        0.72 + v * (line - 0.74) - slope,
        0.03 + 0.1 * (1 - across ** 4) * (1 - 0.35 * v) + fold,
      ]
    },
    0x33507c,
  )
  const buttons = [0.86, 0.98, 1.1].map((y) =>
    polished(
      spindle(
        { x: 0, z: 0 },
        [
          [0.014, 0],
          [0.014, 0.01],
          [0, 0.012],
        ],
        BRASS,
        6,
      )
        .rotateX(Math.PI / 2)
        .translate(at[0] + 0.1, y, 0.148),
    ),
  )
  const scarf = [-0.028, 0.03].map((by, i) =>
    surface(
      4,
      8,
      (u, v) => [
        at[2] + by + (u - 0.5) * 0.075,
        0.92 + 0.07 * i + v * (line - 0.93 - 0.07 * i),
        0.05 +
          0.02 * i +
          0.012 * Math.sin(v * 9 + i) +
          0.015 * Math.sin(Math.PI * u),
      ],
      i ? 0xd9574a : 0xbe4338,
    ),
  )
  const hat = [
    spindle(
      { x: 0, z: 0 },
      [
        [0.1, 0],
        [0.135, 0.004],
        [0.1, 0.014],
        [0.086, 0.02],
        [0.08, 0.085],
        [0.05, 0.1],
        [0, 0.094],
      ],
      0x6a4a35,
      16,
    ),
    spindle(
      { x: 0, z: 0 },
      [
        [0.089, 0.018],
        [0.086, 0.04],
      ],
      0xbe4338,
      16,
    ),
  ].map((shape) =>
    shape
      .scale(1, 1, 1)
      .rotateX(1.25)
      .translate(at[3] - 0.05, line - 0.04, 0.055),
  )
  return [
    varnished(
      board(
        [-half, half],
        [line - 0.06, line + 0.07],
        0,
        0.035,
        0x7b4528,
        0.014,
      ),
    ),
    ...at.map((x) =>
      polished(
        rod(
          [
            [x, line + 0.02, 0.035],
            [x, line - 0.03, 0.08],
            [x, line - 0.02, 0.11],
            [x, line + 0.02, 0.115],
          ],
          0.011,
          BRASS,
          6,
        ),
      ),
    ),
    ...[coat, ...buttons, ...scarf, ...hat],
  ]
}

/**
 * Counts the pictures of a kind along a room's walls. Rooms start at different
 * ones, by where they are in the inn.
 */
const numberOf = (piece: Hanging, { x, y, scenery }: RoomMap) =>
  scenery.hanging.filter(({ kind }) => kind === piece.kind).indexOf(piece) +
  Math.round((x + y) / CONFIG.unitsPerTile)

const shapesOf = (piece: Hanging, room: RoomMap, kind: Room) => {
  const width = piece.width / CONFIG.unitsPerTile
  switch (piece.kind) {
    case "valance":
    case "curtains": {
      const window = room.windows.find(
        ({ x, y }) => x === piece.x && y === piece.y,
      )
      if (!window) return []
      if (piece.kind === "valance") {
        return valance(width, window.sill, CURTAINS[kind])
      }
      const glass = window.width / CONFIG.unitsPerTile
      return curtains(width, glass, window.sill, CURTAINS[kind])
    }
    case "mirror":
      return mirror(width)
    case "hooks":
      return hooks(width)
    case "jacket":
      return jacket(width)
    case "clock":
      return clockFace(width)
    case "shelf":
      return shelf(width)
    case "notes":
      return noticeboard(width)
    case "toiletries":
      return toiletries(width)
    default:
      return picture(width, FRAMES[piece.kind], numberOf(piece, room))
  }
}

/** The kind of floor in front of a piece, which starts at its wall. */
const kindOf = ({ floors }: RoomMap, { x, y }: Hanging) =>
  floors.find(
    (floor) =>
      x >= floor.x &&
      x <= floor.x + floor.width &&
      y >= floor.y &&
      y <= floor.y + floor.height,
  )?.kind ?? "hallway"

/** How far off straight a picture hangs, one way or the other, in radians. */
const ASKEW = { least: 0.045, most: 0.13 }
/** What it hangs from, over its middle. */
const HOOK = EYES + 0.36

/** As it is once nobody looks after it: a picture is askew, and cloth has faded. */
const neglected = (shape: BufferGeometry, { kind, x, y }: Hanging) => {
  if (kind === "curtains" || kind === "valance") return faded(shape)
  if (!(kind in FRAMES)) return shape
  const turn = randomFrom(Math.round((x + 3 * y) / 100))
  turn()
  const { least, most } = ASKEW
  const side = turn() < 0.5 ? -1 : 1
  return shape
    .translate(0, -HOOK, 0)
    .rotateZ(side * (least + turn() * (most - least)))
    .translate(0, HOOK, 0)
}

/** What hangs in a room, or in a part of it, which is of the `whole` room. */
export const hangingShapes = (
  room: RoomMap,
  whole: RoomMap = room,
  condition: Condition = "good",
): BufferGeometry[] =>
  room.scenery.hanging.flatMap((piece) => {
    const shapes = shapesOf(piece, whole, kindOf(room, piece))
    const worn =
      condition === "worn"
        ? shapes.map((each) => neglected(each, piece))
        : shapes
    return worn.map((shape) => putOnWall(shape, piece))
  })
