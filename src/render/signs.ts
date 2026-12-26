import type { BufferGeometry } from "three"
import type { Dish } from "@/src/sim/state"
import { block, cover, cutout, type Corner } from "./shapes"

/*
 * Signs with words on them, on walls and doors that face south. The letters are
 * shapes too, so they are sharp at any size and need no picture of their own.
 */

const ENAMEL = 0xf8ecd2
const INK = 0x35190f
/** The towel on a sign: blue, to be seen on the enamel. */
const TOWEL = { cloth: 0x3f86ad, stripe: 0xfdf9f0 }

/** The plunger on another, and the one in use: its handle, and its cup. */
export const PLUNGER = { handle: 0xb07a45, cup: 0xa8322a }

/** The cup on another, what is in it, and its steam. */
const CUP = { china: 0x3f86ad, coffee: 0x5a3220, steam: 0xb9a78c }
/** Of a full bin */
const BIN = { tin: 0x7a8a8c, rim: 0x4e5c5e, paper: 0xb9a78c, bottle: 0x3f7a4c }
/** Of clean sheets */
const SHEETS = { cloth: 0x9fb6c4, stripe: 0x3f86ad }
/** Of a shoe */
const SHOE = { leather: 0x7a4326, sole: 0x35190f, lace: 0xfdf9f0 }
/** Of a cobweb, and the bed under it */
const WEB = { thread: 0x6f7f88, bed: 0x3f86ad }

/** How thick the strokes of a letter are, if it is 1 tall. */
const STROKE = 0.17

/** The round letter that another is made of. */
const O = "20,0 0,24 0,76 20,100 48,100 68,76 68,24 48,0 20,0"
const P = "0,0 0,100 42,100 58,86 58,60 42,46 0,46"

/**
 * How capitals are written, stroke by stroke: through these points, right and
 * up from the bottom left, in hundredths of how tall a letter is.
 */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ["0,0 35,100 70,0", "13,34 57,34"],
  Á: ["0,0 35,100 70,0", "13,34 57,34", "28,112 44,126"],
  B: [
    ...["0,0 0,100 44,100 58,90 58,68 42,54 0,54"],
    ...["42,54 66,38 66,12 50,0 0,0"],
  ],
  C: ["62,80 46,100 18,100 0,78 0,22 18,0 46,0 62,20"],
  D: ["0,0 0,100 38,100 62,76 62,24 38,0 0,0"],
  E: ["52,100 0,100 0,0 52,0", "0,52 44,52"],
  É: ["52,100 0,100 0,0 52,0", "0,52 44,52", "22,114 38,128"],
  F: ["0,0 0,100 52,100", "0,52 44,52"],
  G: ["62,80 46,100 18,100 0,78 0,22 18,0 46,0 62,20 62,46 36,46"],
  H: ["0,0 0,100", "62,0 62,100", "0,52 62,52"],
  I: ["0,0 0,100"],
  J: ["46,100 46,18 32,0 14,0 0,18"],
  K: ["0,0 0,100", "58,100 2,46", "20,62 62,0"],
  L: ["0,100 0,0 50,0"],
  M: ["0,0 0,100 40,35 80,100 80,0"],
  N: ["0,0 0,100 64,0 64,100"],
  O: [O],
  Ó: [O, "32,116 48,128"],
  P: [P],
  R: [P, "30,46 62,0"],
  S: ["56,84 42,100 14,100 0,86 0,66 14,54 42,46 56,34 56,14 42,0 14,0 0,16"],
  T: ["0,100 60,100", "30,100 30,0"],
  U: ["0,100 0,22 18,0 44,0 62,22 62,100"],
  V: ["0,100 33,0 66,100"],
  W: ["0,100 20,0 44,70 68,0 88,100"],
  Y: ["0,100 33,48 66,100", "33,48 33,0"],
}

/** The strokes of a letter that is 1 tall. One that isn't here has none. */
const strokesOf = (letter: string) =>
  (LETTERS[letter] ?? []).map((points) =>
    points.split(" ").map((point): Corner => {
      const [right, up] = point.split(",").map(Number)
      return [right / 100, up / 100]
    }),
  )

/** A straight stroke with square ends, half as thick as this each way. */
const stroke = (
  [x1, y1]: Corner,
  [x2, y2]: Corner,
  half: number,
  z: number,
) => {
  const length = Math.hypot(x2 - x1, y2 - y1)
  const [right, up] = [((x2 - x1) / length) * half, ((y2 - y1) / length) * half]
  return cutout(
    [
      [x1 - right + up, y1 - up - right],
      [x2 + right + up, y2 + up - right],
      [x2 + right - up, y2 + up + right],
      [x1 - right - up, y1 - up + right],
    ],
    ...([z, 0.004, INK] as const),
  )
}

/** From one letter to the next, if they are 1 tall. */
const GAP = 0.42
/** From a T or P to an A, which would look as far apart as two words. */
const CLOSE = { pairs: ["TA", "PA"], gap: 0.2 }

/** The strokes of a word whose letters are 1 tall, from its left end. */
export const write = (word: string) => {
  let end = 0
  const strokes = [...word].flatMap((letter, i) => {
    const isClose = CLOSE.pairs.includes(word.slice(i - 1, i + 1))
    const start = i === 0 ? 0 : end + (isClose ? CLOSE.gap : GAP)
    const own = strokesOf(letter)
    end = start + Math.max(0, ...own.flat().map(([right]) => right))
    return own.map((corners) =>
      corners.map(([right, up]): Corner => [start + right, up]),
    )
  })
  return { strokes, wide: end }
}

/** Where a sign is: its middle, its upper edge, and the wall behind it. */
type SignPlace = Readonly<{
  x: number
  top: number
  z: number
  width: number
  /** The colour around it. */
  rim: number
}>

const DEPTH = 0.05
const RIM = 0.04
/** How tall letters are, and how far each line is from the one before. */
const CAPITAL = 0.165
const LINE = 0.235
/** What is free around them at least. */
const MARGIN = { side: 0.08, end: 0.06 }

/** The enamel plate of a sign, this tall, with a rim. */
const plateOf = ({ x, top, z, width, rim }: SignPlace, tall: number) => {
  const plate = (edge: number, depth: number, color: number) =>
    cover(
      block(
        { x: x - width / 2 + edge, z, width: width - 2 * edge, depth },
        ...([top - tall + edge, tall - 2 * edge, color, 0] as const),
      ),
      ...(["plain", 0.7] as const),
    )
  return [plate(0, DEPTH - 0.015, rim), plate(RIM, DEPTH, ENAMEL)]
}

/** How far right and up something on a sign is, how wide and tall, how thick. */
type Shape = readonly [
  at: readonly [left: number, bottom: number, width: number, height: number],
  depth: number,
  color: number,
]

const SUITCASE = { leather: 0x9a5633, strap: 0x3f241a }

const TOASTED = { crust: 0x8a4f1d, crumb: 0xe0a04a }
const FRIED = { edge: 0x9aa3a0, white: 0xffffff, yolk: 0xf59a0c }

/** A sign with a picture on it, for any language, made of blocks. */
const pictureSign = (
  place: SignPlace,
  shapes: readonly Shape[],
): BufferGeometry[] => {
  const { x, top, z } = place
  const tall = 3 * LINE + 2 * MARGIN.end
  const on = ([[left, bottom, width, height], depth, color]: Shape) =>
    block(
      { x: x + left, z: z + DEPTH, width, depth },
      ...([top - tall + bottom, height, color, 0] as const),
    )
  return [...plateOf(place, tall), ...shapes.map(on)]
}

/** A sign with a towel on it, hanging over its rail. */
export const towelSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.4, 0.66, 0.8, 0.05], 0.01, INK],
    [[-0.27, 0.13, 0.54, 0.6], 0.02, TOWEL.cloth],
    [[-0.27, 0.22, 0.54, 0.08], 0.025, TOWEL.stripe],
  ])

/** A sign with a plunger on it. */
export const plungerSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.045, 0.34, 0.09, 0.4], 0.02, PLUNGER.handle],
    [[-0.16, 0.26, 0.32, 0.12], 0.025, PLUNGER.cup],
    [[-0.26, 0.12, 0.52, 0.16], 0.025, PLUNGER.cup],
  ])

/** A sign with a steaming cup on it. */
export const cupSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.26, 0.2, 0.42, 0.3], 0.02, CUP.china],
    [[-0.34, 0.12, 0.58, 0.05], 0.02, CUP.china],
    [[-0.22, 0.45, 0.34, 0.05], 0.025, CUP.coffee],
    [[0.16, 0.27, 0.12, 0.16], 0.015, CUP.china],
    [[-0.16, 0.56, 0.05, 0.16], 0.015, CUP.steam],
    [[0.01, 0.56, 0.05, 0.16], 0.015, CUP.steam],
  ])

/** A slice of toast, seen from the front, from this far left. */
const sliceAt = (left: number): Shape[] => [
  [[left + 0.03, 0.14, 0.42, 0.44], 0.015, TOASTED.crust],
  [[left, 0.42, 0.48, 0.24], 0.015, TOASTED.crust],
  [[left + 0.08, 0.19, 0.32, 0.42], 0.02, TOASTED.crumb],
]
/** An egg, seen from above, as round as blocks make it. */
const eggAt = (left: number): Shape[] => [
  [[left, 0.24, 0.5, 0.32], 0.022, FRIED.edge],
  [[left + 0.08, 0.16, 0.34, 0.48], 0.022, FRIED.edge],
  [[left + 0.03, 0.27, 0.44, 0.26], 0.026, FRIED.white],
  [[left + 0.11, 0.19, 0.28, 0.42], 0.026, FRIED.white],
  [[left + 0.16, 0.3, 0.19, 0.2], 0.03, FRIED.yolk],
]

/** A sign with a breakfast on it. */
export const dishSign = (place: SignPlace, what: Dish): BufferGeometry[] =>
  pictureSign(place, [
    ...(what === "eggs" ? [] : sliceAt(what === "toast" ? -0.24 : -0.48)),
    ...(what === "toast" ? [] : eggAt(what === "eggs" ? -0.25 : -0.04)),
  ])

/** The red of a sign that says there is none. */
export const NO_COFFEE = 0xc23127

/** A red bar across a sign, for there to be none of what is on it. */
const crossed = ({ x, top, z, width }: SignPlace) => {
  const tall = 3 * LINE + 2 * MARGIN.end
  const long = Math.hypot(width, tall) * 0.84
  return block(
    { x: -long / 2, z: 0, width: long, depth: 0.02 },
    ...([-0.045, 0.09, NO_COFFEE, 0] as const),
  )
    .rotateZ(Math.PI / 5)
    .translate(x, top - tall / 2, z + DEPTH + 0.02)
}

/** One of a coffee machine that is empty: a cup, crossed out. */
export const noCoffeeSign = (place: SignPlace): BufferGeometry[] => [
  ...cupSign(place),
  crossed(place),
]

/** How high a sign with a picture on it is. */
export const PICTURE_HEIGHT = 3 * LINE + 2 * MARGIN.end

/** A sign with a suitcase on it. */
export const suitcaseSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.13, 0.58, 0.26, 0.14], 0.015, SUITCASE.strap],
    [[-0.07, 0.56, 0.14, 0.1], 0.018, ENAMEL],
    [[-0.34, 0.14, 0.68, 0.46], 0.02, SUITCASE.leather],
    [[-0.22, 0.14, 0.07, 0.46], 0.025, SUITCASE.strap],
    [[0.15, 0.14, 0.07, 0.46], 0.025, SUITCASE.strap],
  ])

/** A sign with a shower on it, that runs. */
export const showerSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.38, 0.16, 0.05, 0.58], 0.015, INK],
    [[-0.38, 0.7, 0.4, 0.05], 0.015, INK],
    [[-0.04, 0.62, 0.06, 0.1], 0.015, INK],
    [[-0.2, 0.56, 0.38, 0.07], 0.02, INK],
    ...[-0.19, -0.03, 0.13].flatMap((left): Shape[] => [
      [[left, 0.38, 0.05, 0.11], 0.015, TOWEL.cloth],
      [[left, 0.18, 0.05, 0.11], 0.015, TOWEL.cloth],
    ]),
  ])

/** A sign with a bin on it that is too full. */
export const binSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.2, 0.12, 0.4, 0.38], 0.02, BIN.tin],
    [[-0.25, 0.48, 0.5, 0.06], 0.025, BIN.rim],
    [[-0.17, 0.54, 0.16, 0.12], 0.015, BIN.paper],
    [[0.02, 0.54, 0.13, 0.17], 0.015, BIN.bottle],
  ])

/** A sign with a cobweb on it, and who made it. */
export const webSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    // From the corner above, over a bed
    [[-0.42, 0.7, 0.62, 0.025], 0.015, WEB.thread],
    [[-0.42, 0.24, 0.025, 0.485], 0.015, WEB.thread],
    [[-0.42, 0.56, 0.42, 0.025], 0.015, WEB.thread],
    [[-0.28, 0.4, 0.025, 0.325], 0.015, WEB.thread],
    [[-0.42, 0.4, 0.24, 0.025], 0.015, WEB.thread],
    [[-0.12, 0.54, 0.025, 0.185], 0.015, WEB.thread],
    [[0.17, 0.42, 0.015, 0.3], 0.015, WEB.thread],
    [[0.12, 0.33, 0.115, 0.1], 0.02, INK],
    [[-0.1, 0.12, 0.5, 0.12], 0.025, WEB.bed],
  ])

/** A sign with a stack of folded sheets on it, with a stripe at their folds. */
export const sheetsSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(
    place,
    [0.14, 0.34, 0.54].flatMap((bottom): Shape[] => [
      [[-0.34, bottom, 0.68, 0.13], 0.02, SHEETS.cloth],
      [[0.22, bottom, 0.12, 0.13], 0.025, SHEETS.stripe],
    ]),
  )

/** A sign with one shoe on it, from the side. */
export const shoeSign = (place: SignPlace): BufferGeometry[] =>
  pictureSign(place, [
    [[-0.34, 0.16, 0.68, 0.07], 0.02, SHOE.sole],
    [[-0.32, 0.23, 0.62, 0.15], 0.02, SHOE.leather],
    [[-0.32, 0.38, 0.34, 0.24], 0.02, SHOE.leather],
    [[-0.1, 0.42, 0.16, 0.04], 0.025, SHOE.lace],
    [[-0.1, 0.51, 0.16, 0.04], 0.025, SHOE.lace],
  ])

/** A sign of enamel with a name on it, a word to a line. */
export const nameSign = (name: string, place: SignPlace): BufferGeometry[] => {
  const { x, top, z, width } = place
  const words = name.toUpperCase().split(" ")
  const tall = words.length * LINE + 2 * MARGIN.end
  return [
    ...plateOf(place, tall),
    ...words.flatMap((word, line) => {
      const { strokes, wide } = write(word)
      // The letters of a long word are narrower, and drawn with a finer brush.
      const across = Math.min(CAPITAL, (width - 2 * MARGIN.side) / wide)
      const base = top - tall / 2 + (words.length / 2 - line - 0.5) * LINE
      const at = ([right, up]: Corner): Corner => [
        x + (right - wide / 2) * across,
        base + (up - 0.5) * CAPITAL,
      ]
      return strokes.flatMap((corners) =>
        corners
          .slice(1)
          .map((corner, i) =>
            stroke(
              at(corners[i]),
              at(corner),
              (STROKE * across) / 2,
              z + DEPTH,
            ),
          ),
      )
    }),
  ]
}
