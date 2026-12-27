import type { Tools } from "./building"
import type { Channel, Vec } from "./mason"

/*
 * Letters bent of glass tubes, as a neon sign has them. A thin bright line on something dark
 * can be read by night, where a wide one is lost in its own glow.
 */

type Point = readonly [x: number, y: number]
/** Up to 1 high, from its own left edge. Each stroke is one tube. */
type Letter = Readonly<{ wide: number; strokes: readonly (readonly Point[])[] }>

const LETTERS: Readonly<Record<string, Letter>> = {
  D: {
    wide: 0.84,
    strokes: [
      [
        ...([
          [0.2, 0.86],
          [0.18, 0.5],
          [0.14, 0.04],
        ] as const),
      ],
      [
        ...([
          [-0.06, 0.8],
          [0.08, 0.96],
          [0.38, 0.98],
          [0.66, 0.78],
        ] as const),
        ...([
          [0.7, 0.42],
          [0.5, 0.1],
          [0.2, 0.01],
          [-0.04, 0.08],
        ] as const),
      ],
    ],
  },
  o: {
    wide: 0.52,
    strokes: [
      [
        ...([
          [0.3, 0.55],
          [0.12, 0.5],
          [0.04, 0.24],
          [0.16, 0.02],
        ] as const),
        ...([
          [0.34, 0.08],
          [0.42, 0.32],
          [0.3, 0.55],
          [0.42, 0.46],
        ] as const),
        ...([[0.56, 0.5]] as const),
      ],
    ],
  },
  t: {
    wide: 0.42,
    strokes: [
      [
        ...([
          [0.18, 0.92],
          [0.14, 0.5],
          [0.12, 0.14],
          [0.24, 0.01],
        ] as const),
        [0.4, 0.12],
      ],
      [
        [-0.02, 0.62],
        [0.34, 0.66],
      ],
    ],
  },
  "'": {
    wide: 0.16,
    strokes: [
      [
        [0.08, 1],
        [0.02, 0.78],
      ],
    ],
  },
  s: {
    wide: 0.42,
    strokes: [
      [
        ...([
          [0.36, 0.5],
          [0.22, 0.58],
          [0.08, 0.48],
          [0.16, 0.32],
        ] as const),
        ...([
          [0.32, 0.2],
          [0.24, 0.02],
          [0, 0.07],
        ] as const),
      ],
    ],
  },
  i: {
    wide: 0.28,
    strokes: [
      [
        [0.08, 0.55],
        [0.05, 0.2],
        [0.14, 0.01],
        [0.28, 0.12],
      ],
      [
        [0.1, 0.76],
        [0.12, 0.8],
      ],
    ],
  },
  n: {
    wide: 0.56,
    strokes: [
      [
        [0.06, 0.56],
        [0.05, 0.3],
        [0.03, 0.01],
      ],
      [
        ...([
          [0.05, 0.3],
          [0.2, 0.54],
          [0.35, 0.48],
          [0.34, 0.16],
        ] as const),
        ...([
          [0.42, 0.01],
          [0.56, 0.12],
        ] as const),
      ],
    ],
  },
  m: {
    wide: 0.84,
    strokes: [
      [
        [0.06, 0.56],
        [0.05, 0.3],
        [0.03, 0.01],
      ],
      [
        [0.05, 0.3],
        [0.18, 0.54],
        [0.32, 0.46],
        [0.31, 0.01],
      ],
      [
        ...([
          [0.32, 0.3],
          [0.46, 0.54],
          [0.6, 0.48],
          [0.6, 0.16],
        ] as const),
        ...([
          [0.68, 0.01],
          [0.84, 0.12],
        ] as const),
      ],
    ],
  },
  e: {
    wide: 0.46,
    strokes: [
      [
        ...([
          [0.04, 0.26],
          [0.28, 0.32],
          [0.36, 0.48],
          [0.22, 0.57],
        ] as const),
        ...([
          [0.06, 0.4],
          [0.06, 0.14],
          [0.2, 0.01],
          [0.46, 0.14],
        ] as const),
      ],
    ],
  },
  r: {
    wide: 0.4,
    strokes: [
      [
        [0.06, 0.56],
        [0.05, 0.3],
        [0.03, 0.01],
      ],
      [
        [0.05, 0.28],
        [0.16, 0.5],
        [0.36, 0.54],
      ],
    ],
  },
  a: {
    wide: 0.54,
    strokes: [
      [
        ...([
          [0.4, 0.46],
          [0.22, 0.57],
          [0.05, 0.36],
          [0.08, 0.06],
        ] as const),
        ...([
          [0.26, 0.04],
          [0.4, 0.3],
        ] as const),
      ],
      [
        [0.42, 0.56],
        [0.38, 0.16],
        [0.46, 0.01],
        [0.58, 0.12],
      ],
    ],
  },
  E: {
    wide: 0.66,
    strokes: [
      [
        ...([
          [0.62, 0.86],
          [0.4, 0.99],
          [0.14, 0.84],
          [0.3, 0.56],
        ] as const),
        ...([
          [0.46, 0.54],
          [0.2, 0.5],
          [0.04, 0.2],
          [0.26, 0],
        ] as const),
        ...([[0.62, 0.16]] as const),
      ],
    ],
  },
  C: {
    wide: 0.68,
    strokes: [
      [
        ...([
          [0.62, 0.8],
          [0.44, 0.98],
          [0.16, 0.82],
          [0.03, 0.4],
        ] as const),
        ...([
          [0.2, 0.03],
          [0.42, 0.02],
          [0.66, 0.2],
        ] as const),
      ],
    ],
  },
  " ": { wide: 0.32, strokes: [] },
}
const SLANT = 0.16
/** Between two of its bends, so many pieces */
const FINE = 3

export const canBend = (text: string) => [...text].every((it) => it in LETTERS)

/** Smoothly through all of them, as glass bends. */
const smooth = (points: readonly Point[]): readonly Point[] => {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))]
  const through = points.slice(1).flatMap((_, i) =>
    Array.from({ length: FINE }, (_, by): Point => {
      const t = by / FINE
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      const on = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
      return [on(0), on(1)]
    }),
  )
  return points.length < 3 ? points : [...through, points[points.length - 1]]
}

/** By the middle of it all, as large as it can be there, with its front to the south. */
export const bendTubes = (
  { m }: Pick<Tools, "m">,
  text: string,
  [x, y, z]: Vec,
  [width, height]: readonly [number, number],
  color: number,
  {
    channel = "neon",
    glow = 2.1,
    house = 0,
    back = 0x2a1428,
  }: Readonly<{
    channel?: Channel
    glow?: number
    house?: number
    /** What its letters are cut of, behind the tubes */
    back?: number
  }> = {},
) => {
  const letters = [...text].map((it) => LETTERS[it])
  const long = letters.reduce((sum, { wide }) => sum + wide, 0)
  // With room for how thick they are
  const size = Math.min(height * 0.86, width / (long + SLANT + 0.2))
  let from = -(long + SLANT) / 2
  const tubes = letters.flatMap(({ wide, strokes }) => {
    const own = strokes.map((points) =>
      smooth(points).map(([px, py]): Vec => [
        x + (from + px + py * SLANT) * size,
        y + (py - 0.5) * size,
        z,
      ]),
    )
    from += wide
    return own
  })
  const thick = Math.max(0.02, size * 0.034)
  for (const tube of tubes) {
    m.with({ house, gloss: 0.5 }, () =>
      m.rod(
        tube.map(([px, py, pz]): Vec => [px, py, pz - thick * 2.6]),
        thick * 2.7,
        back,
        5,
      ),
    )
    m.with({ house, glow, channel }, () => m.rod(tube, thick, color, 5))
  }
}
