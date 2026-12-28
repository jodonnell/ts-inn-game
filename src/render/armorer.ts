import { lump, piece, SUIT, withBody } from "@/src/shared/render/bodies"
import { plainClothes, softBrow } from "@/src/shared/render/clothes"
import { brows } from "@/src/shared/render/heads"
import { polished, rod, spindle } from "@/src/shared/render/shapes"
import type { Lodger } from "./lodgers"

const [COPPER, PATCH, IRON] = [0xc06a38, 0xd9b978, 0x4a4650]
const [LEATHER, STRAP, BEARD] = [0x7a4a2c, 0x4e2f20, 0xc9c2b8]

/** Ambrose, who mends pans: an apron of leather, a short white beard, and his best pot on his head. */
export const ARMORER: Lodger = {
  head: {
    ...{ skin: 0xbf7350, size: [0.352, 0.345, 0.335], pear: 0.07 },
    lumps: [
      [1, -0.05, 0.1, 0.05, 0.08],
      [-1, -0.05, 0.1, 0.05, 0.08],
    ],
    ...{ eye: 0.15, pupil: 0.21 },
    mouth: { wide: 0.12, open: 0.11, hang: 0.02 },
    teeth: [],
  },
  top: (head) => {
    const [x, y, z] = head.on([0, 1, -0.05])
    return [
      ...brows(head, softBrow(0.18, -0.02), ...([0.026, BEARD] as const)),
      // The beard goes round under the chin, for the mouth to be seen.
      ...[-0.62, -0.32, 0, 0.32, 0.62].map((side, i) =>
        lump(
          head.on([side, -0.86 + 0.42 * side * side, 0.72], -0.005),
          ...([[0.085, 0.07 + 0.012 * (i % 2), 0.06], BEARD] as const),
          { tilt: side * 0.7, sides: 9, rings: 7 },
        ),
      ),
      // A pot upside down, with its rim round his brow
      polished(
        spindle(
          { x, z },
          [
            [0.226, y - 0.105],
            [0.244, y - 0.1],
            [0.244, y - 0.085],
            [0.224, y - 0.08],
            [0.215, y + 0.05],
            [0.195, y + 0.068],
            [0, y + 0.072],
          ],
          ...([COPPER, 20] as const),
        ),
      ),
      // Where it was mended, and its handle, which looks to his left and back
      lump([x + 0.1, y - 0.01, z + 0.187], [0.042, 0.036, 0.014], PATCH, {
        ...{ turn: 0.5, sides: 6, rings: 5 },
      }),
      rod(
        [
          [x + 0.2, y - 0.02, z - 0.06],
          [x + 0.31, y - 0.005, z - 0.12],
          [x + 0.43, y + 0.03, z - 0.18],
        ],
        ...([0.019, IRON] as const),
      ),
    ]
  },
  night: 0xb58a5c,
  day: (skin) => [
    ...plainClothes(0x4f7f86, 0x4b4038, 0xe6d6b0)(skin),
    ...withBody([
      // The apron, with a strap round his neck and one round his back
      piece(
        SUIT,
        [8, 5],
        (u, v) => [(2 * u - 1) * (v > 0.6 ? 0.6 : 1.05), 0.31 + v * 0.35],
        ...([0.014, LEATHER] as const),
      ),
      piece(
        SUIT,
        [20, 1],
        (u, v) => [(2 * u - 1) * Math.PI, 0.45 + v * 0.026],
        ...([0.018, STRAP] as const),
      ),
      // A spoon in his pocket, for tapping on things
      lump([0.055, 0.6, 0.135], [0.018, 0.026, 0.01], 0xc8ccd2, {
        ...{ sides: 8, rings: 6 },
      }),
      rod(
        [
          [0.055, 0.58, 0.132],
          [0.058, 0.52, 0.14],
        ],
        ...([0.006, 0xc8ccd2] as const),
      ),
    ]),
  ],
}
