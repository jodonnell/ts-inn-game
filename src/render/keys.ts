import { TorusGeometry, type BufferGeometry } from "three"
import {
  ball,
  block,
  cover,
  join,
  paint,
  polished,
  rod,
  spindle,
  turnedSouth,
  varnished,
  type Corner,
} from "@/src/shared/render/shapes"
import { nailedBoard } from "./barePatches"
import { nameSign } from "./signs"

/*
 * The keys of the guest rooms, the board that they hang on, and the numbers of rooms.
 */

/** Brighter than other brass, as keys are what players look for. */
export const KEY_BRASS = 0xf6c445

/** In the order of the world's guest rooms: for each key and behind its hook. */
export const KEY_COLORS = [
  ...[0xe8664d, 0x2fa8a0, 0x9a6fc4, 0x6f9e3f],
  // Pink, apart from the coral and the purple, and from the manager's blue
  0xf04fa0,
  // Those of the first wing: gold, sky blue, brick, navy and olive
  ...[0xe0a52a, 0x58b4e0, 0x9c3f34, 0x2f4d8f, 0x8a8438],
]

/** How each figure is written, from its bottom left to its top right corner. */
export const FIGURES: Readonly<Record<string, readonly Corner[]>> = {
  0: [
    [0.5, 0],
    [0.15, 0.2],
    [0.1, 0.5],
    [0.15, 0.8],
    [0.5, 1],
    [0.85, 0.8],
    [0.9, 0.5],
    [0.85, 0.2],
    [0.5, 0],
  ],
  1: [
    [0.22, 0.74],
    [0.55, 1],
    [0.55, 0.5],
    [0.55, 0],
  ],
  2: [
    [0.12, 0.72],
    [0.45, 1],
    [0.85, 0.74],
    [0.5, 0.36],
    [0.1, 0.02],
    [0.5, 0],
    [0.92, 0.02],
  ],
  3: [
    [0.12, 0.9],
    [0.6, 0.98],
    [0.75, 0.72],
    [0.4, 0.53],
    [0.82, 0.3],
    [0.6, 0.02],
    [0.1, 0.1],
  ],
  4: [
    [0.7, 0],
    [0.7, 1],
    [0.05, 0.3],
    [0.95, 0.3],
  ],
  5: [
    [0.85, 1],
    [0.22, 1],
    [0.15, 0.56],
    [0.55, 0.62],
    [0.82, 0.38],
    [0.7, 0.08],
    [0.4, 0],
    [0.1, 0.1],
  ],
  6: [
    [0.78, 0.94],
    [0.4, 0.86],
    [0.14, 0.5],
    [0.16, 0.16],
    [0.5, 0],
    [0.84, 0.16],
    [0.84, 0.42],
    [0.5, 0.56],
    [0.17, 0.4],
  ],
  7: [
    [0.1, 1],
    [0.88, 1],
    [0.55, 0.5],
    [0.38, 0],
  ],
  8: [
    [0.5, 0.54],
    [0.18, 0.74],
    [0.24, 0.94],
    [0.5, 1],
    [0.76, 0.94],
    [0.82, 0.74],
    [0.5, 0.54],
    [0.13, 0.32],
    [0.16, 0.08],
    [0.5, 0],
    [0.84, 0.08],
    [0.87, 0.32],
    [0.5, 0.54],
  ],
  9: [
    [0.22, 0.06],
    [0.6, 0.14],
    [0.86, 0.5],
    [0.84, 0.84],
    [0.5, 1],
    [0.16, 0.84],
    [0.16, 0.58],
    [0.5, 0.44],
    [0.83, 0.6],
  ],
}

/** The number of a room, this tall around a spot, on what faces south. */
export const numberOf = (
  label: string,
  [x, y, z]: readonly [number, number, number],
  tall: number,
  color: number,
) => {
  const wide = 0.62 * tall
  return [...label].flatMap((figure, i) => {
    const strokes = FIGURES[figure]
    if (!strokes) return []
    const left = x + (i - label.length / 2) * wide
    return [
      rod(
        strokes.map(([right, up]) => [
          left + right * wide,
          y + (up - 0.5) * tall,
          z,
        ]),
        ...([0.1 * tall, color] as const),
      ),
    ]
  })
}

const enamel = (shape: BufferGeometry) => cover(shape, "plain", 0.7)

/** The number of a room on a round plate, its back at this spot. */
export const numberPlate = (
  label: string,
  [x, y, z]: readonly [number, number, number],
  color: number,
) => [
  enamel(
    turnedSouth(
      [x, y, z],
      [
        [0.15, 0],
        [0.15, 0.03],
        [0.135, 0.045],
        [0, 0.047],
      ],
      color,
      24,
    ),
  ),
  polished(
    paint(
      new TorusGeometry(0.15, 0.014, 6, 28).translate(x, y, z + 0.025),
      KEY_BRASS,
    ),
  ),
  ...numberOf(label, [x, y, z + 0.048], 0.17, 0xfffaf0),
]

/** A guest room as signs tell of it. */
export type Signed = Readonly<{
  color: number
  label: string
  /** What the room is called, if that isn't only its number. */
  name?: string
}>

/** A big brass key with a coloured tag, hanging from its middle, facing south. */
export const keyShape = (color: number, label: string) => {
  const ring = (x: number, y: number, radius: number, thick: number) =>
    paint(new TorusGeometry(radius, thick, 8, 18).translate(x, y, 0), KEY_BRASS)
  const bar = (
    ...[x, y, width, height]: readonly [number, number, number, number]
  ) => block({ x, z: -0.028, width, depth: 0.056 }, y, height, KEY_BRASS, 0.012)
  const collar = (y: number) =>
    spindle(
      { x: 0, z: 0 },
      [
        [0.03, y - 0.022],
        [0.052, y],
        [0.03, y + 0.022],
      ],
      ...([KEY_BRASS, 10] as const),
    )
  return join([
    ...[
      ring(0, 0, 0.1, 0.034),
      ring(-0.078, -0.078, 0.034, 0.02),
      ring(0.078, -0.078, 0.034, 0.02),
      collar(-0.145),
      collar(-0.19),
      spindle(
        { x: 0, z: 0 },
        [
          [0, -0.435],
          [0.03, -0.43],
          [0.034, -0.11],
        ],
        ...([KEY_BRASS, 10] as const),
      ),
      bar(0.01, -0.42, 0.14, 0.055),
      bar(0.01, -0.335, 0.115, 0.05),
      bar(0.1, -0.42, 0.05, 0.1),
    ].map(polished),
    rod(
      [
        [-0.03, -0.09, 0.025],
        [-0.1, -0.06, 0.035],
        [-0.125, -0.1, 0.025],
      ],
      ...([0.011, 0x5b3522] as const),
    ),
    block(
      { x: -0.215, z: -0.02, width: 0.175, depth: 0.05 },
      -0.325,
      0.235,
      color,
      0.02,
    ),
    ...numberOf(label, [-0.1275, -0.215, 0.032], 0.13, 0xfdf6e3),
  ])
}

/** Light, to be seen before the board and the key */
const PLANKS = [0xc9a270, 0xb58d5c] as const

/** As wide as the sign of a room's name can be without being the next one's. */
const SIGN_WIDTH = 1.5

type Hook = Readonly<{ x: number; y: number; z: number }>
/** How far the board of the keys goes below their hooks. */
const BELOW_HOOKS = 0.62
/** And how far above them. */
const BOARD_ABOVE = 0.45
const LAMP = { lit: 0x3dff6e, dark: 0x26332b }

/** A sign that hangs from the board of the keys, below one of their hooks. */
const hungSign = ({ x, y, z }: Hook, words: string, rim: number) => {
  const bottom = y - BELOW_HOOKS
  const top = bottom - 0.06
  // Clear of the rail along the wall
  const out = z + 0.07
  return [
    ...nameSign(words, { x, top, z: out, width: SIGN_WIDTH, rim }),
    ...[-0.4, 0.4].map((aside) =>
      polished(
        rod(
          [
            [x + aside, top - 0.02, out + 0.02],
            [x + aside, bottom, z + 0.06],
          ],
          ...([0.016, KEY_BRASS, 1] as const),
        ),
      ),
    ),
  ]
}

/** The one below the key of a room that is reserved, with a red rim. */
export const reservedSign = (hook: Hook, words: string) =>
  join(hungSign(hook, words, 0xa8322a))

/**
 * A little lamp on top of the board of the keys, over the hook of a room: its glass is
 * bright green while it is lit, and dark while it isn't.
 */
export const readyLamp = ({ x, y, z }: Hook, isLit: boolean) => {
  const foot = { x, z: z + 0.02 }
  const bottom = y + BOARD_ABOVE + 0.04
  return join([
    polished(
      spindle(
        foot,
        [
          [0.15, bottom],
          [0.15, bottom + 0.03],
          [0.12, bottom + 0.045],
          [0, bottom + 0.045],
        ],
        ...([KEY_BRASS, 16] as const),
      ),
    ),
    cover(
      ball(foot, bottom + 0.14, 0.13, isLit ? LAMP.lit : LAMP.dark),
      ...(["plain", 0.9] as const),
    ),
  ])
}

/**
 * Two boards nailed across a key and its hook, as on the door of its room: nobody can be
 * given that one. The number over it can still be read.
 */
export const planksAtKey = ({ x, y, z }: Hook) =>
  join(
    [-0.62, 0.62].flatMap((tilt, i) =>
      nailedBoard(0.66, 0.024 * i, PLANKS[i], 0.12).map((shape) =>
        // Clear of the key and its hook
        shape.rotateZ(tilt).translate(x, y - 0.2, z + 0.2),
      ),
    ),
  )

/**
 * A board on a wall that faces south, with a hook for each key, on a plate
 * under the number of its room. If the room has a name, that hangs below the
 * board on a sign, where there is more space for it.
 */
export const keyRack = (hooks: readonly (Signed & Hook)[]) => {
  const left = Math.min(...hooks.map(({ x }) => x)) - 0.43
  const right = Math.max(...hooks.map(({ x }) => x)) + 0.43
  const [{ y, z }] = hooks
  const [bottom, top] = [y - BELOW_HOOKS, y + BOARD_ABOVE]
  const wide = right - left
  const wood = (...args: Parameters<typeof block>) => varnished(block(...args))
  return join([
    wood(
      { x: left, z: z - 0.1, width: wide, depth: 0.12 },
      bottom,
      top - bottom,
      0x5a2a1c,
      0,
    ),
    // Its frame
    wood(
      { x: left - 0.03, z: z - 0.1, width: wide + 0.06, depth: 0.19 },
      top - 0.01,
      0.05,
      0x94442b,
      0.02,
    ),
    wood(
      { x: left - 0.02, z: z - 0.1, width: wide + 0.04, depth: 0.17 },
      bottom - 0.03,
      0.055,
      0x94442b,
      0.02,
    ),
    ...[left, right - 0.05].map((x) =>
      varnished(
        block(
          { x, z: z - 0.1, width: 0.05, depth: 0.15 },
          bottom,
          top - bottom,
          0x8a3d27,
          0.012,
        ),
        true,
      ),
    ),
    ...hooks.flatMap(({ name, color, ...hook }) =>
      name ? hungSign(hook, name, color) : [],
    ),
    ...hooks.flatMap(({ x, color, label }) => [
      enamel(
        block(
          { x: x - 0.28, z: z - 0.05, width: 0.56, depth: 0.085 },
          y - 0.53,
          0.64,
          0xf8ecd2,
          0.015,
        ),
      ),
      ...numberPlate(label, [x, y + 0.28, z + 0.02], color),
      polished(
        rod(
          [
            [x, y + 0.085, z],
            [x, y + 0.07, z + 0.1],
            [x, y + 0.075, z + 0.15],
            [x, y + 0.12, z + 0.165],
          ],
          ...([0.02, KEY_BRASS, 8] as const),
        ),
      ),
    ]),
  ])
}
