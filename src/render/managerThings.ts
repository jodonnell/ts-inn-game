import type { BufferGeometry } from "three"
import { MANAGER_SUIT } from "./people"
import { shade } from "./bodies"
import {
  BRASS,
  block,
  cover,
  cutout,
  polished,
  rod,
  spindle,
  surface,
  varnished,
  WALNUT,
  type Corner,
} from "./shapes"

/*
 * What hangs on the walls of the manager's room. As in `hangings.ts`, each is
 * built as if on a wall that faces south, around the middle of it on the floor.
 */

/** Two hooks, with the jacket of the manager's suit on a hanger, and a tie. */
export const jacket = (width: number): BufferGeometry[] => {
  const line = 1.5
  const [middle, beside] = [-0.12 * width, 0.36 * width]
  const [hem, collar] = [0.78, 1.4]
  /** How far from the middle it goes at this height, from 0 to 1. */
  const wide = (v: number) =>
    0.185 - 0.022 * Math.sin(Math.PI * Math.min(1, v * 1.2))
  const at = (across: number, v: number, lift = 0) => {
    const slope = 0.075 * across ** 2 * v ** 5
    const round = 1 - Math.abs(across) ** 3.5
    return [
      middle + across * wide(v),
      hem + v * (collar - hem) - slope,
      0.035 + lift + 0.085 * round,
    ] as const
  }
  const sleeve = (side: 1 | -1) =>
    surface(
      6,
      7,
      (u, v) => {
        const across = 2 * u - 1
        return [
          middle + side * (0.205 + 0.02 * (1 - v)) + across * 0.048,
          hem + 0.05 + v * (collar - hem - 0.115) - 0.03 * across * side * v,
          0.02 + 0.085 * Math.sqrt(1 - 0.96 * across ** 2),
        ]
      },
      shade(MANAGER_SUIT.cloth, 0.94),
    )
  const lapel = (side: 1 | -1) =>
    surface(
      2,
      5,
      (u, v) => {
        const [inner, outer] = [
          0.02 + 0.2 * v,
          0.06 + 0.2 * v + 0.42 * Math.sin(Math.PI * Math.min(1, v * 0.66)),
        ]
        const along = side === 1 ? u : 1 - u
        return at(
          side * (inner + along * (outer - inner)),
          0.42 + 0.56 * v,
          0.008,
        )
      },
      MANAGER_SUIT.lapel,
    )
  const button = (y: number) =>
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
        .translate(middle + 0.015, y, 0.122),
    )
  return [
    varnished(
      block(
        { x: -width / 2, z: 0, width, depth: 0.035 },
        line - 0.06,
        0.13,
        WALNUT.body,
        0.014,
      ),
    ),
    ...[middle, beside].map((x) =>
      polished(
        rod(
          [
            [x, line + 0.02, 0.035],
            [x, line - 0.03, 0.08],
            [x, line + 0.02, 0.115],
          ],
          0.011,
          BRASS,
          6,
        ),
      ),
    ),
    // The ends of the hanger in its shoulders, and the hook of it
    varnished(
      rod(
        [
          [middle - 0.14, collar - 0.03, 0.07],
          [middle, collar + 0.025, 0.08],
          [middle + 0.14, collar - 0.03, 0.07],
        ],
        0.014,
        WALNUT.front,
        6,
      ),
    ),
    surface(16, 12, (u, v) => at(2 * u - 1, v), MANAGER_SUIT.cloth),
    ...([1, -1] as const).flatMap((side) => [sleeve(side), lapel(side)]),
    // Where it closes, and a pocket on each side
    surface(
      1,
      4,
      (u, v) => at(-0.02 + 0.05 * u, 0.02 + 0.42 * v, 0.004),
      shade(MANAGER_SUIT.cloth, 0.75),
    ),
    ...([-1, 1] as const).map((side) =>
      surface(
        2,
        1,
        (u, v) => at(side * 0.52 + 0.36 * (u - 0.5), 0.24 + 0.05 * v, 0.006),
        shade(MANAGER_SUIT.cloth, 0.78),
      ),
    ),
    ...[1.0, 1.08].map(button),
    // The manager's badge
    polished(
      block(
        { x: middle + 0.085, z: 0.1, width: 0.06, depth: 0.02 },
        1.22,
        0.03,
        BRASS,
        0,
      ),
    ),
    surface(
      2,
      6,
      (u, v) => [
        beside + (u - 0.5) * (0.085 - 0.045 * v),
        1 + v * (line - 1) - (v === 0 ? 0.05 * (1 - Math.abs(2 * u - 1)) : 0),
        0.095 + 0.01 * Math.sin(Math.PI * u),
      ],
      MANAGER_SUIT.tie,
    ),
  ]
}

/** What stands on the shelf from its left: how wide and tall, and its colour. */
const ON_SHELF: readonly (readonly [number, number, number])[] = [
  [0.055, 0.23, 0x8f3f35],
  [0.05, 0.23, 0x8f3f35],
  [0.06, 0.26, 0x2f5f72],
  [0.04, 0.2, 0xd79b45],
  [0.065, 0.24, 0x4a6b4c],
  [0.045, 0.21, 0xe9dcc0],
  [0.07, 0.27, 0x5d4a78],
]
/** Boxes with a pale label, for the papers of the inn. */
const FILES = [0x2f5f72, 0x2f5f72, 0x8f3f35]

/**
 * Books, boxes of papers and a stack of letters. It hangs high, as people stand
 * at this wall with keys in their hands.
 */
export const shelf = (width: number): BufferGeometry[] => {
  const half = width / 2
  const top = 1.395
  const deep = 0.17
  let x = -half + 0.07
  const books = ON_SHELF.flatMap(([wide, tall, color], i) => {
    const from = x
    x += wide + 0.004
    const book = {
      x: from,
      z: 0.02,
      width: wide,
      depth: 0.12 + 0.008 * (i % 3),
    }
    return [
      cover(block(book, top, tall, color, 0.012), "plain", 0.3),
      // Gilt over its back
      cover(
        block(
          {
            ...book,
            x: from + 0.004,
            width: wide - 0.008,
            depth: book.depth + 0.002,
          },
          top + tall * 0.72,
          0.018,
          0xe3bd72,
          0,
        ),
        "plain",
        0.4,
      ),
    ]
  })
  const files = FILES.flatMap((color, i) => {
    const from = half - 0.1 - (i + 1) * 0.112
    return [
      cover(
        block(
          { x: from, z: 0.015, width: 0.105, depth: 0.145 },
          top,
          0.27,
          color,
          0.01,
        ),
        "plain",
        0.15,
      ),
      block(
        { x: from + 0.022, z: 0.1, width: 0.061, depth: 0.0625 },
        top + 0.11,
        0.1,
        0xf6ead2,
        0,
      ),
    ]
  })
  // Letters that lie there, tied up with ribbon
  const letters = [0xf6ead2, 0xe9d3b0, 0xdfe6ea, 0xf6ead2].map((color, i) =>
    block(
      {
        x: -0.06 + 0.006 * (i % 2),
        z: 0.025,
        width: 0.22,
        depth: 0.12 - 0.006 * (i % 3),
      },
      top + 0.022 * i,
      0.02,
      color,
      0,
    ),
  )
  return [
    varnished(
      block(
        { x: -half, z: 0, width, depth: deep },
        top - 0.04,
        0.04,
        WALNUT.front,
        0.013,
      ),
    ),
    ...[-half + 0.12, half - 0.16].map((from) =>
      varnished(
        block(
          { x: from, z: 0, width: 0.04, depth: 0.12 },
          top - 0.085,
          0.05,
          WALNUT.body,
          0,
        ),
      ),
    ),
    ...[...books, ...files, ...letters],
    block(
      { x: 0.035, z: 0.024, width: 0.022, depth: 0.123 },
      top,
      0.09,
      0xb5503a,
      0,
    ),
  ]
}

/** What is pinned up: its middle, size, colour and how far it is turned. */
const NOTES: readonly (readonly [
  ...[x: number, y: number, width: number, height: number],
  ...[color: number, turn: number],
])[] = [
  [-0.31, 0.02, 0.28, 0.34, 0xfdf6e3, 0.03],
  [-0.04, 0.09, 0.17, 0.21, 0xf2cf72, -0.07],
  [-0.02, -0.13, 0.2, 0.13, 0xcfe0ea, 0.05],
  [0.2, -0.06, 0.18, 0.25, 0xfdf6e3, -0.04],
  [0.38, 0.09, 0.17, 0.17, 0xf0c3ae, 0.08],
  [0.39, -0.14, 0.15, 0.12, 0xf6ead2, -0.06],
]

/** Cork in a wooden frame, with the week's work and other notes on it. */
export const noticeboard = (width: number): BufferGeometry[] => {
  const half = width / 2
  const [middle, up, edge] = [1.32, 0.29, 0.04]
  const scale = width / 1.1
  const bar = (
    ...[x, y, wide, tall]: readonly [number, number, number, number]
  ) =>
    varnished(
      block({ x, z: 0, width: wide, depth: 0.04 }, y, tall, WALNUT.body, 0.013),
    )
  /** A flat piece on a note, from its middle. */
  const on = (
    [x, y, , , , turn]: (typeof NOTES)[number],
    [right, rise, wide, tall]: readonly [number, number, number, number],
    out: number,
    color: number,
  ) => {
    const corners = (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
    ).map(([east, north]): Corner => {
      const [dx, dy] = [right + (east * wide) / 2, rise + (north * tall) / 2]
      return [
        scale * x + dx * Math.cos(turn) - dy * Math.sin(turn),
        middle + y + dx * Math.sin(turn) + dy * Math.cos(turn),
      ]
    })
    return cutout(corners, out, 0.002, color)
  }
  const notes = NOTES.flatMap((note, i) => {
    const [, , wide, tall, color] = note
    const lines = Math.round(tall / 0.055) - 2
    return [
      on(note, [0, 0, wide, tall], 0.02 + 0.002 * (i % 2), color),
      ...Array.from({ length: lines }, (_, line) =>
        on(
          note,
          [
            ...([-0.01 * (line % 3), tall / 2 - 0.085 - line * 0.05] as const),
            ...([wide * (0.72 - 0.08 * (line % 3)), 0.014] as const),
          ],
          0.0245,
          0x8fa0ae,
        ),
      ),
      spindle(
        { x: 0, z: 0 },
        [
          [0.013, 0],
          [0.016, 0.012],
          [0, 0.018],
        ],
        [0xc0392f, 0x2f6a8a, 0xd79b45][i % 3],
        7,
      )
        .rotateX(Math.PI / 2)
        .translate(scale * note[0], middle + note[1] + tall / 2 - 0.028, 0.024),
    ]
  })
  return [
    block(
      { x: -half + 0.02, z: 0, width: width - 0.04, depth: 0.018 },
      middle - up + 0.02,
      2 * up - 0.04,
      0xc79a63,
      0,
    ),
    bar(-half, middle - up, width, edge),
    bar(-half, middle + up - edge, width, edge),
    bar(-half, middle - up, edge, 2 * up),
    bar(half - edge, middle - up, edge, 2 * up),
    ...notes,
  ]
}
