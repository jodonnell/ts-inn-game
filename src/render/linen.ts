import { onRug } from "./rugs"
import { block, join, surface } from "@/src/shared/render/shapes"

/*
 * Sheets and towels: from the supply closet, off a bed, and out of the washer.
 */

export const CLOTH = { white: 0xfdf9f0, blue: 0x4c86a3, pale: 0xb9d0de }
/** A towel as it was dropped: in folds, pulled together, with striped ends. */
export const towel = (
  [width, depth, height]: readonly [number, number, number],
  seed: number,
  [color, stripe]: readonly [number, number],
) =>
  surface(
    36,
    16,
    (u, v) => {
      const [along, across] = [2 * u - 1, 2 * v - 1]
      // Its ends fan out, and its sides go in and out.
      const pinch = 0.66 + 0.3 * along ** 2 + 0.04 * Math.sin(9 * along + seed)
      const bend = 0.12 * Math.sin(2.6 * along + seed)
      const edge = (1 - across ** 6) * (1 - along ** 10)
      const folds =
        0.5 +
        0.3 * Math.sin(8 * across + 2 * Math.sin(2.5 * along + seed)) +
        0.2 * Math.sin(5 * along + 3 * across + 2 * seed)
      const heap = 1 - 0.65 * along ** 2
      return [
        (width / 2) * along * (1 - 0.05 * across ** 2),
        height * edge * heap * (0.3 + 0.7 * folds),
        (-depth / 2) * (across * pinch + bend) * 0.92,
      ]
    },
    (u) =>
      [2, 3, 5, 30, 32, 33].includes(Math.floor(u * 36)) ? stripe : color,
  )

/**
 * A clean towel from the supply closet, folded, with a stripe across it: from the
 * height that it is held at up, or on top of any rug.
 */
export const foldedTowel = () => {
  const [width, depth, fold] = [0.46, 0.34, 0.07]
  const layer = (bottom: number, less: number) =>
    block(
      {
        ...{ x: -width / 2 + less, z: -depth / 2 + less },
        ...{ width: width - 2 * less, depth: depth - less },
      },
      ...([bottom, fold, CLOTH.white, 0.03] as const),
    )
  const stripe = block(
    { x: width / 2 - 0.15, z: -depth / 2 - 0.004, width: 0.07, depth },
    ...([0.004, 2 * fold, CLOTH.blue, 0.03] as const),
  )
  return onRug(
    join([layer(0, 0), layer(fold, 0.008), stripe.translate(0, 0.004, 0)]),
  )
}

/** The linen that a bed was stripped of: sheets in a heap. */
export const usedLinen = () =>
  onRug(
    join([
      towel([1, 0.74, 0.3], 2, [CLOTH.white, CLOTH.pale]).rotateY(0.1),
      towel([0.7, 0.5, 0.22], 5, [CLOTH.pale, CLOTH.white])
        .rotateY(-0.7)
        .translate(-0.08, 0.13, 0.02),
    ]),
  )

/** The same out of the washer: twisted together, and darker as it is wet. */
export const wetLinen = () =>
  onRug(
    join([
      towel([0.86, 0.5, 0.26], 3, [0xa9bfcc, 0x8fa9b8]).rotateY(0.35),
      towel([0.62, 0.42, 0.2], 6, [0x8fa9b8, 0xa9bfcc])
        .rotateY(-0.5)
        .translate(0.05, 0.14, 0),
    ]),
  )

/** A heap of towels, smaller than one of sheets, with stripes. */
const heapOfTowels = (colors: readonly [number, number]) =>
  onRug(
    join([
      towel([0.62, 0.46, 0.16], 1, colors).rotateY(0.4),
      towel([0.46, 0.36, 0.13], 4, colors)
        .rotateY(-0.9)
        .translate(0.06, 0.08, 0.03),
    ]),
  )

/** The used towels of who has left, and the same out of the washer. */
export const usedTowels = () => heapOfTowels([CLOTH.white, CLOTH.blue])
export const wetTowels = () => heapOfTowels([0x8fa9b8, 0x3f6188])

/** Clean sheets from the supply closet, folded flat, one on another. */
export const cleanLinen = () => {
  const [width, depth, fold] = [0.62, 0.44, 0.06]
  return onRug(
    join(
      [CLOTH.white, CLOTH.pale, CLOTH.white, CLOTH.pale].map((color, i) =>
        block(
          {
            x: -width / 2,
            z: -depth / 2,
            width,
            depth: depth - 0.01 * (i % 2),
          },
          ...([i * fold, fold - 0.004, color, 0.025] as const),
        ),
      ),
    ),
  )
}
