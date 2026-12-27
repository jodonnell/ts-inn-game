import { mess } from "./building"
import type { Colors, Mason, Vec } from "./mason"

/* What cars have in common: wheels, lamps, and glass that one makes something out behind. */

export const CHROME = 0xc4ccd8
const [TYRE, GAP] = [0x24242c, 0x0e0e14]
type Four<T> = readonly [T, T, T, T]

/** Something round that looks to the south: how far from its middle, and how far out, by rings. */
const round = (
  m: Mason,
  [x, y]: readonly [number, number],
  rings: readonly (readonly [radius: number, out: number])[],
  colorOf: (ring: number, side: number) => number,
  sides = 14,
) => {
  const at = ([radius, out]: readonly [number, number], side: number): Vec => {
    const way = (side / sides) * Math.PI * 2
    return [x + Math.sin(way) * radius, y + Math.cos(way) * radius, out]
  }
  rings.slice(1).forEach((ring, i) => {
    const before = rings[i]
    const [rise, run] = [ring[1] - before[1], before[0] - ring[0]]
    const long = Math.hypot(rise, run) || 1
    const out = (side: number): Vec => {
      const way = (side / sides) * Math.PI * 2
      return [
        (Math.sin(way) * rise) / long,
        (Math.cos(way) * rise) / long,
        run / long,
      ]
    }
    for (let side = 0; side < sides; side += 1)
      m.patch(
        [
          at(before, side + 1),
          at(before, side),
          at(ring, side),
          at(ring, side + 1),
        ],
        colorOf(i, side),
        [out(side + 1), out(side), out(side), out(side + 1)],
      )
  })
}

/** With a white band and a cap of chrome, in a dark arch. It looks to the south. */
const wheel = (m: Mason, r: number, wide: number, isFlat: boolean) => {
  // The arch, a bit over the wheel
  const arch = (i: number): Vec => {
    const way = (i / 10 - 0.5) * Math.PI
    return [Math.sin(way) * (r + 0.07), r + Math.cos(way) * (r + 0.06), 0.05]
  }
  for (let i = 0; i < 10; i += 1)
    m.patch([arch(i), [0, r, 0.05], arch(i + 1), arch(i)], GAP)
  m.with({ gloss: 0.12 }, () =>
    round(
      m,
      [0, r - (isFlat ? 0.03 : 0)],
      [
        [r, -wide / 2],
        [r, wide * 0.34],
        [r * 0.93, wide * 0.5],
        [r * 0.74, wide * 0.52],
      ],
      (ring) => (ring === 2 ? 0xb8b2a8 : TYRE),
      16,
    ),
  )
  m.with({ gloss: 1 }, () =>
    round(
      m,
      [0, r - (isFlat ? 0.03 : 0)],
      [
        [r * 0.74, wide * 0.52],
        [r * 0.68, wide * 0.4],
        [r * 0.44, wide * 0.4],
        [r * 0.36, wide * 0.6],
        [0, wide * 0.68],
      ],
      (ring, side) =>
        ring === 1
          ? side % 2
            ? 0x6a7282
            : 0x9aa2b2
          : ring === 0
            ? 0x585f6e
            : CHROME,
      12,
    ),
  )
}

/** On both sides, at these places along it. One of them may have lost its air. */
export const wheels = (
  m: Mason,
  half: number,
  at: readonly number[],
  r: number,
  flat?: number,
) =>
  at.forEach((z, i) => {
    for (const side of [-1, 1])
      m.at({ x: side * (half - 0.1), z, turn: side }, () =>
        wheel(m, r, 0.2, i * 2 + (side > 0 ? 1 : 0) === flat),
      )
  })

/** A round lamp to the south, or to the north if it is `red`: glass in a ring of chrome. */
export const lamp = (
  m: Mason,
  [x, y, z]: Vec,
  r: number,
  color: number,
  { glow = 0, isBack = false } = {},
) =>
  m.at({ x, z, turn: isBack ? 2 : 0 }, () => {
    m.with({ gloss: 1 }, () =>
      round(
        m,
        [0, y],
        [
          [r * 1.32, -0.08],
          [r * 1.3, 0.02],
          [r, 0.035],
        ],
        () => CHROME,
        12,
      ),
    )
    m.with(glow ? { glow, channel: "dying" } : { gloss: 0.92 }, () =>
      round(
        m,
        [0, y],
        [
          [r, 0.02],
          [r * 0.72, 0.055],
          [0, 0.075],
        ],
        (ring, side) =>
          // Its glass is cut in ribs.
          side % 2 || ring ? color : (color & 0xfefefe) >> 1,
        12,
      ),
    )
  })

/**
 * A pane, by its corners against the clock from the lower left on. `on` draws upon it, by how far
 * along and how far up, from 0 to 1.
 */
export const pane = (
  m: Mason,
  [a, b, c, d]: Four<Vec>,
  colors: Colors,
  draw?: (
    on: (
      corners: readonly (readonly [number, number])[],
      color: number,
    ) => void,
  ) => void,
) => {
  const at = (u: number, v: number, lift: number): Vec => {
    const mix = (i: 0 | 1 | 2) =>
      (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v
    return [
      mix(0) + out[0] * lift,
      mix(1) + out[1] * lift,
      mix(2) + out[2] * lift,
    ]
  }
  const [p, q] = [
    [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    [d[0] - b[0], d[1] - b[1], d[2] - b[2]],
  ]
  const cross = [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ]
  const long = Math.hypot(...cross) || 1
  const out = cross.map((each) => each / long) as unknown as Vec
  m.with({ gloss: 0.95 }, () => {
    m.patch([a, b, c, d], colors)
    let lift = 0.004
    draw?.((corners, color) => {
      const all = corners.map(([u, v]) => at(u, v, lift))
      for (let i = 1; i < all.length - 1; i += 1)
        m.patch([all[0], all[i], all[i + 1], all[0]], color)
      lift += 0.0015
    })
  })
}

/** What one makes out behind a pane: the top of a bench, and the sky across the glass. */
export const bench = (
  on: (corners: readonly (readonly [number, number])[], color: number) => void,
  [from, to]: readonly [number, number],
  high: number,
  color: number,
) => {
  const soft = 0.05
  on(
    [
      [from, 0],
      [to, 0],
      [to, high - 0.08],
      [to - soft, high],
      [from + soft, high],
      [from, high - 0.08],
    ],
    color,
  )
}
export const skyAcross = (
  on: (corners: readonly (readonly [number, number])[], color: number) => void,
  seed: number,
) => {
  const from = 0.12 + mess(seed) * 0.5
  for (const [by, wide] of [
    [0, 0.09],
    [0.13, 0.03],
  ])
    on(
      [
        [from + by, 0.04],
        [from + by + wide, 0.04],
        [from + by + wide + 0.16, 0.96],
        [from + by + 0.16, 0.96],
      ],
      0x6d86ac,
    )
}
