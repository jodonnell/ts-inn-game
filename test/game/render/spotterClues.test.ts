import { Color } from "three"
import { expect, it } from "vitest"
import { HUES } from "@/src/game/render/spotter/clues"
import { COLOURS } from "@/src/game/sim/spotter/clues"

/* The clues of the diner's code, which the walker has to tell apart to say what they see. */

type Triple = readonly [number, number, number]
const times = (rows: readonly Triple[], [r, g, b]: Triple): Triple =>
  rows.map(([x, y, z]) => x * r + y * g + z * b) as unknown as Triple

/** How the two common kinds of weak colour vision see it at worst, by Machado et al. 2009, in linear light. */
const EYES: Readonly<Record<string, readonly Triple[]>> = {
  usual: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
}
/** In Oklab, in which as far apart looks as different. */
const labOf = (linear: Triple): Triple =>
  times(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    times(
      [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
      ],
      linear,
    ).map((each) => Math.cbrt(Math.max(0, each))) as unknown as Triple,
  )
/** From about this on two of them can't be mixed up, also when they aren't side by side. */
const APART = 0.17

it.each(Object.keys(EYES))("has boxes that %s eyes can tell apart", (eyes) => {
  const seen = COLOURS.map((name) => {
    const { r, g, b } = new Color(HUES[name])
    return labOf(times(EYES[eyes], [r, g, b]))
  })
  const near = seen.flatMap((one, i) =>
    seen
      .slice(i + 1)
      .map((other, j) => ({
        pair: `${COLOURS[i]} ${COLOURS[i + 1 + j]}`,
        far: Math.hypot(...one.map((each, at) => each - other[at])),
      }))
      .filter(({ far }) => far < APART),
  )
  expect(near).toEqual([])
})
