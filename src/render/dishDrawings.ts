import { BufferAttribute, BufferGeometry } from "three"
import { coursesOf, FILLINGS } from "@/src/sim/recipes"
import type { Breakfast, Course, Filling } from "@/src/sim/state"
import { paint, type Corner } from "@/src/shared/render/shapes"

/*
 * Flat drawings of what the kitchen makes, one for each dish, wherever an order is told: on
 * the slips on its wall, and on the doors of who ordered what is in hand. Each is told from
 * the others by its outline as well as its colours, as both are seen small.
 */

const DRAWN = {
  crust: 0x8a4f1d,
  bread: 0xe0a04a,
  white: 0xfffefa,
  rim: 0x6f7f86,
  yolk: 0xf59a0c,
  juice: 0xff7a12,
  straw: 0xc8322e,
  lean: 0xa8281c,
  fat: 0xffc27a,
  ham: 0xf08a94,
  cheese: 0xffcf3a,
  tomato: 0xd8281e,
  soup: 0xe2561c,
  cream: 0xfff3dc,
  china: 0x2f8f86,
  cake: 0xc9752a,
  batter: 0xf3cf86,
  butter: 0xffef7a,
}

/** What is ordered, as far as it is drawn. */
export type Ordered = Pick<Breakfast, "what" | "fillings">

/** Something flat to draw with, in three corners each, and how far out from the paper. */
export type Drawn = Readonly<{
  corners: readonly Corner[]
  color: number
  out: number
}>

export const rectangle = (
  [x, y]: Corner,
  width: number,
  height: number,
): Corner[] => {
  const [west, east] = [x - width / 2, x + width / 2]
  const [low, high] = [y - height / 2, y + height / 2]
  return [
    [west, low],
    [east, low],
    [east, high],
    [west, low],
    [east, high],
    [west, high],
  ]
}

const SIDES = 14
const disc = ([x, y]: Corner, wide: number, high: number): Corner[] =>
  Array.from({ length: SIDES }, (_, i) => {
    const at = (turn: number): Corner => [
      x + wide * Math.cos((2 * Math.PI * turn) / SIDES),
      y + high * Math.sin((2 * Math.PI * turn) / SIDES),
    ]
    return [[x, y] as Corner, at(i), at(i + 1)]
  }).flat()

const lowerHalf = ([x, y]: Corner, wide: number, high: number): Corner[] =>
  Array.from({ length: SIDES / 2 }, (_, i) => {
    const at = (turn: number): Corner => [
      x + wide * Math.cos(Math.PI * (1 + (2 * turn) / SIDES)),
      y + high * Math.sin(Math.PI * (1 + (2 * turn) / SIDES)),
    ]
    return [[x, y] as Corner, at(i), at(i + 1)]
  }).flat()

/** A stroke of a pen that is this wide. */
export const stroke = (from: Corner, to: Corner, thick: number): Corner[] => {
  const [right, up] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(right, up)
  const [along, across] = [
    [(right / long) * thick * 0.4, (up / long) * thick * 0.4],
    [((-up / long) * thick) / 2, ((right / long) * thick) / 2],
  ]
  const corner = ([x, y]: Corner, way: number, side: number): Corner => [
    x + way * along[0] + side * across[0],
    y + way * along[1] + side * across[1],
  ]
  const [a, b] = [corner(from, -1, -1), corner(to, 1, -1)]
  const [c, d] = [corner(to, 1, 1), corner(from, -1, 1)]
  return [a, b, c, a, c, d]
}

/** A slice of toast this large, with its two round ears. */
const drawnToast = ([x, y]: Corner, size: number): Drawn[] =>
  [
    { by: 1, color: DRAWN.crust, out: 0.012 },
    { by: 0.76, color: DRAWN.bread, out: 0.018 },
  ].map(({ by, color, out }) => ({
    corners: [
      ...rectangle([x, y - 0.08 * size], 0.78 * size * by, 0.8 * size * by),
      ...[-0.2, 0.2].flatMap((off) =>
        disc(
          [x + off * size * by, y + 0.26 * size * by],
          ...([0.27 * size * by, 0.22 * size * by] as const),
        ),
      ),
    ],
    ...{ color, out },
  }))

const drawnEgg = ([x, y]: Corner, size: number): Drawn[] => [
  {
    corners: disc([x, y], 0.54 * size, 0.46 * size),
    color: DRAWN.rim,
    out: 0.021,
  },
  {
    corners: disc([x, y], 0.48 * size, 0.4 * size),
    color: DRAWN.white,
    out: 0.027,
  },
  {
    corners: disc([x + 0.04 * size, y + 0.03 * size], 0.21 * size, 0.2 * size),
    ...{ color: DRAWN.yolk, out: 0.033 },
  },
]

/** A tall glass, narrower at its foot, with a straw in it. */
const drawnJuice = ([x, y]: Corner, size: number): Drawn[] => {
  const glass = (by: number, top: number): Corner[] => {
    const [low, high] = [y - 0.46 * size * by, y + top * size]
    const [foot, rim] = [0.2 * size * by, 0.29 * size * by]
    return [
      [x - foot, low],
      [x + foot, low],
      [x + rim, high],
      [x - foot, low],
      [x + rim, high],
      [x - rim, high],
    ]
  }
  return [
    {
      corners: stroke([x, y], [x + 0.2 * size, y + 0.52 * size], 0.1 * size),
      ...{ color: DRAWN.straw, out: 0.01 },
    },
    { corners: glass(1, 0.36), color: DRAWN.rim, out: 0.036 },
    { corners: glass(0.76, 0.24), color: DRAWN.juice, out: 0.042 },
  ]
}

/** A stack of three from the side, on a plate, with butter on it. */
const drawnPancakes = ([x, y]: Corner, size: number): Drawn[] => [
  {
    corners: rectangle([x, y - 0.4 * size], 1.02 * size, 0.09 * size),
    ...{ color: DRAWN.rim, out: 0.012 },
  },
  ...[-0.25, -0.04, 0.17].flatMap((up, i): Drawn[] => {
    const at: Corner = [x + (i === 1 ? 0.03 : -0.02) * size, y + up * size]
    const layer = (by: number): Corner[] => [
      ...rectangle(at, 0.66 * size, 0.2 * size * by),
      ...[-0.33, 0.33].flatMap((off) =>
        disc(
          [at[0] + off * size, at[1]],
          ...([0.1 * size * by, 0.1 * size * by] as const),
        ),
      ),
    ]
    return [
      { corners: layer(1), color: DRAWN.cake, out: 0.018 + 0.004 * i },
      { corners: layer(0.45), color: DRAWN.batter, out: 0.034 },
    ]
  }),
  {
    corners: rectangle([x, y + 0.34 * size], 0.26 * size, 0.16 * size),
    ...{ color: DRAWN.butter, out: 0.038 },
  },
]

/** Two strips that curl, each with a line of fat. */
const drawnBacon = ([x, y]: Corner, size: number): Drawn[] =>
  [0.2, -0.2].flatMap((up, i) => {
    const bends = [-0.45, -0.15, 0.15, 0.45].map((right, k): Corner => [
      x + right * size,
      y + (up + (k % 2 === i ? 0.09 : -0.09)) * size,
    ])
    const line = (thick: number) =>
      bends.slice(1).flatMap((bend, k) => stroke(bends[k], bend, thick * size))
    return [
      { corners: line(0.27), color: DRAWN.lean, out: 0.044 },
      { corners: line(0.08), color: DRAWN.fat, out: 0.05 },
    ]
  })

/** A bowl from the side, with soup in it, and steam over that. */
const drawnSoup = ([x, y]: Corner, size: number): Drawn[] => [
  ...[-0.17, 0.12].map((off) => ({
    corners: [
      ...stroke(
        [x + (off - 0.05) * size, y + 0.28 * size],
        [x + (off + 0.05) * size, y + 0.4 * size],
        0.08 * size,
      ),
      ...stroke(
        [x + (off + 0.05) * size, y + 0.4 * size],
        [x + (off - 0.03) * size, y + 0.54 * size],
        0.08 * size,
      ),
    ],
    ...{ color: DRAWN.rim, out: 0.012 },
  })),
  {
    // The lower half of a disc, on a foot
    corners: [
      ...lowerHalf([x, y + 0.08 * size], 0.52 * size, 0.5 * size),
      ...rectangle([x, y - 0.42 * size], 0.4 * size, 0.1 * size),
    ],
    ...{ color: DRAWN.china, out: 0.036 },
  },
  {
    corners: disc([x, y + 0.08 * size], 0.52 * size, 0.17 * size),
    ...{ color: DRAWN.china, out: 0.04 },
  },
  {
    corners: disc([x, y + 0.08 * size], 0.42 * size, 0.11 * size),
    ...{ color: DRAWN.soup, out: 0.046 },
  },
]

/** From the side: two slices of bread, and between them what is in it. */
const drawnSandwich = (
  [x, y]: Corner,
  size: number,
  fillings: readonly Filling[] = FILLINGS,
): Drawn[] => {
  const each = 0.56 / fillings.length
  const slice = (up: number, high: number): Drawn => ({
    corners: [
      ...rectangle([x, y + up * size], 0.84 * size, high * size),
      ...[-0.42, 0.42].flatMap((off) =>
        disc(
          [x + off * size, y + up * size],
          ...([0.07 * size, (high / 2) * size] as const),
        ),
      ),
    ],
    ...{ color: DRAWN.crust, out: 0.014 },
  })
  const layers = FILLINGS.filter((filling) => fillings.includes(filling))
  return [
    slice(-0.38, 0.18),
    slice(0.38, 0.22),
    ...layers.map((filling, i) => ({
      corners: rectangle(
        [x, y + (0.28 - (i + 0.5) * each) * size],
        ...([1.02 * size, 0.88 * each * size] as const),
      ),
      ...{ color: DRAWN[filling], out: 0.02 },
    })),
  ]
}

const DRAWINGS: Readonly<
  Record<Exclude<Course, "sandwich">, (middle: Corner, size: number) => Drawn[]>
> = {
  toast: drawnToast,
  eggs: drawnEgg,
  juice: drawnJuice,
  pancakes: drawnPancakes,
  bacon: drawnBacon,
  soup: drawnSoup,
}

/** Where each of so many on one slip is drawn, and how large, to the size of one alone. */
const SPREAD: readonly (readonly Readonly<{ at: Corner; by: number }>[])[] = [
  [{ at: [0, 0], by: 1 }],
  [
    { at: [-0.2, 0.08], by: 0.8 },
    { at: [0.16, -0.14], by: 0.8 },
  ],
  [
    { at: [-0.24, 0.2], by: 0.68 },
    { at: [0.06, -0.22], by: 0.68 },
    { at: [0.32, 0.18], by: 0.68 },
  ],
  [
    { at: [-0.28, 0.24], by: 0.6 },
    { at: [-0.22, -0.24], by: 0.6 },
    { at: [0.24, -0.22], by: 0.6 },
    { at: [0.28, 0.24], by: 0.6 },
  ],
]

/** What an order is drawn as, around a spot, no larger than this each way. */
export const drawnDish = (
  { what, fillings }: Ordered,
  [x, y]: Corner,
  size: number,
): Drawn[] => {
  const courses = coursesOf(what)
  const spread = SPREAD[Math.min(courses.length, SPREAD.length) - 1]
  return courses.flatMap((course, i) => {
    const { at, by } = spread[i % spread.length]
    const middle: Corner = [x + at[0] * size, y + at[1] * size]
    return course === "sandwich"
      ? drawnSandwich(middle, by * size, fillings)
      : DRAWINGS[course](middle, by * size)
  })
}

/** The same as a shape, which faces south, with its middle at the origin. */
export const dishShape = (what: Ordered, size: number): BufferGeometry[] =>
  drawnDish(what, [0, 0], size).map(({ corners, color, out }) => {
    const places = corners.flatMap(([x, y]) => [x, y, out])
    const normals = corners.flatMap(() => [0, 0, 1])
    return paint(
      new BufferGeometry()
        .setAttribute(
          "position",
          new BufferAttribute(new Float32Array(places), 3),
        )
        .setAttribute(
          "normal",
          new BufferAttribute(new Float32Array(normals), 3),
        ),
      color,
    )
  })
