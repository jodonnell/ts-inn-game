import type { Mason, Vec } from "./mason"

/*
 * Something round and long, such as the body of a car: made of sections across it, from its
 * back to its front, with a skin over them.
 */

/** So far along, so wide and so high there. */
export type Section = readonly [z: number, half: number, high: number]

/** So many pieces the skin has, from the one side over the top to the other. */
export const ACROSS = 10
/** How boxy it is: at 1 it is round, and at 0 it is a box. */
const BOXY = 0.42

const pointOf = ([z, half, high]: Section, foot: number, k: number): Vec => {
  const angle = Math.PI * (1 - k / ACROSS)
  const [across, up] = [Math.cos(angle), Math.sin(angle)]
  return [
    half * Math.sign(across) * Math.abs(across) ** BOXY,
    foot + (high - foot) * Math.max(0, up) ** BOXY,
    z,
  ]
}
const unit = ([x, y, z]: Vec): Vec => {
  const long = Math.hypot(x, y, z) || 1
  return [x / long, y / long, z / long]
}

export const hull = (
  m: Pick<Mason, "patch">,
  sections: readonly Section[],
  foot: number,
  /** By the piece across, and that along it */
  colorOf: (across: number, along: number) => number,
) => {
  const at = (i: number, k: number) => pointOf(sections[i], foot, k)
  const wayOut = (i: number, k: number): Vec => {
    const [a, b] = [Math.max(0, k - 1), Math.min(ACROSS, k + 1)]
    const [c, d] = [Math.max(0, i - 1), Math.min(sections.length - 1, i + 1)]
    const [left, right] = [at(i, a), at(i, b)]
    const [back, front] = [at(c, k), at(d, k)]
    const across = [right[0] - left[0], right[1] - left[1]]
    const along: Vec = [
      front[0] - back[0],
      front[1] - back[1],
      front[2] - back[2],
    ]
    const flat = unit([-across[1], across[0], 0])
    // Leaning to where it gets lower
    const slope =
      (flat[0] * along[0] + flat[1] * along[1]) / Math.max(0.05, along[2])
    return unit([flat[0], flat[1], -slope])
  }
  for (let i = 0; i < sections.length - 1; i += 1)
    for (let k = 0; k < ACROSS; k += 1) {
      const four = [
        [i + 1, k],
        [i + 1, k + 1],
        [i, k + 1],
        [i, k],
      ] as const
      const [a, b, c, d] = four.map(([by, on]) => at(by, on))
      const [na, nb, nc, nd] = four.map(([by, on]) => wayOut(by, on))
      m.patch([a, b, c, d], colorOf(k, i), [na, nb, nc, nd])
    }
  // Its two ends
  for (const [i, isFront] of [
    [0, false],
    [sections.length - 1, true],
  ] as const)
    for (let k = 0; k < ACROSS / 2; k += 1) {
      const [a, b] = [at(i, k), at(i, k + 1)]
      const [c, d] = [at(i, ACROSS - k - 1), at(i, ACROSS - k)]
      m.patch(
        isFront ? [a, d, c, b] : [d, a, b, c],
        colorOf(k, isFront ? i : -1),
      )
    }
}
