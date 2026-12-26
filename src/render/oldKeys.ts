import type { BufferGeometry } from "three"
import { keyOfMark, MARKS, type Mark, type OldKeyId } from "@/src/sim/oldKeys"
import { RUG_HEIGHT } from "./rugs"
import {
  block,
  cutout,
  join,
  polished,
  type Corner,
} from "@/src/shared/render/shapes"

/*
 * The old keys that lie about while a guest is locked in, each with a mark for a bow, and
 * that mark by itself, for the lock.
 */

/** Dull, for nobody to take them for those of the guest rooms. */
const OLD_IRON = 0x8d8a86

/** Each is told by its colour from afar, and by its shape without that. */
export const MARK_COLORS: Readonly<Record<Mark, number>> = {
  ...{ moon: 0x4f86ef, star: 0xffc31f },
  ...{ heart: 0xe8354f, clover: 0x35ad57 },
}

/** So many corners round the middle, each as far out as this has it. */
const round = (
  count: number,
  cornerAt: (angle: number, i: number) => Corner,
): readonly Corner[] =>
  Array.from({ length: count }, (_, i) =>
    cornerAt((2 * Math.PI * i) / count, i),
  )

/** Their outlines, about 1 across and with their middle at the origin. */
const OUTLINES: Readonly<Record<Mark, readonly Corner[]>> = {
  moon: [
    // Round its back, and along the inside again
    ...Array.from({ length: 13 }, (_, i): Corner => {
      const angle = Math.PI * (0.3 + (1.4 * i) / 12)
      return [0.12 + 0.5 * Math.cos(angle), 0.5 * Math.sin(angle)]
    }),
    ...Array.from({ length: 11 }, (_, i): Corner => {
      const angle = Math.PI * (1.62 - (1.24 * (i + 1)) / 12)
      return [0.3 + 0.41 * Math.cos(angle), 0.41 * Math.sin(angle)]
    }),
  ],
  star: round(10, (angle, i) => {
    const far = i % 2 === 0 ? 0.52 : 0.23
    return [far * Math.sin(angle), far * Math.cos(angle)]
  }),
  heart: round(24, (angle) => [
    0.5 * Math.sin(angle) ** 3,
    (13 * Math.cos(angle) -
      5 * Math.cos(2 * angle) -
      2 * Math.cos(3 * angle) -
      Math.cos(4 * angle)) /
      32 +
      0.06,
  ]),
  clover: round(36, (angle) => {
    const far = 0.2 + 0.32 * Math.abs(Math.cos(1.5 * angle)) ** 0.7
    return [far * Math.sin(angle), far * Math.cos(angle)]
  }),
}

/** A mark this large with its middle here, that faces south with its back at this z. */
export const markShape = (
  mark: Mark,
  [x, y, z]: readonly [number, number, number],
  size: number,
  depth: number,
): BufferGeometry =>
  cutout(
    OUTLINES[mark].map(([across, up]) => [across * size, up * size]),
    ...([0, depth, MARK_COLORS[mark]] as const),
  ).translate(x, y, z)

/** One of the keys, lying with its middle at the origin. */
export const oldKeyShape = (id: OldKeyId): BufferGeometry => {
  const mark = MARKS.find((each) => keyOfMark(each) === id)!
  const iron = (
    ...[x, y, width, height]: readonly [number, number, number, number]
  ) =>
    polished(
      block({ x, z: 0.01, width, depth: 0.07 }, y, height, OLD_IRON, 0.015),
    )
  return join([
    markShape(mark, [-0.24, 0, 0], 0.46, 0.1),
    iron(-0.06, -0.045, 0.52, 0.09),
    iron(0.24, -0.2, 0.08, 0.18),
    iron(0.38, -0.2, 0.08, 0.18),
  ])
    .rotateX(-Math.PI / 2)
    .translate(0, RUG_HEIGHT + 0.01, 0)
}
