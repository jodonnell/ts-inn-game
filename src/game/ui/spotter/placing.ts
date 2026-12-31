import type { ScreenPoint } from "@/src/shared/render/camera"
import type { Rect } from "@/src/shared/sim/places"

/* Where the marks go over the drone's picture, so that none hides another or the walker. */

type Size = Readonly<{ width: number; height: number }>

const isIn = ({ x, y }: ScreenPoint, { x: left, y: top, ...size }: Rect) =>
  x > left && x < left + size.width && y > top && y < top + size.height

const widened = ({ x, y, width, height }: Rect, by: number): Rect => ({
  ...{ x: x - by, y: y - by },
  ...{ width: width + 2 * by, height: height + 2 * by },
})

/** So far from what covers them the mark is still over them, in pixels. */
const BESIDE = 12

/**
 * Where somebody is shown who is there: over them, or as near to that as it can be seen. Then
 * `turn` says which way they are from it, by the clock from the right on.
 */
export const shownAt = (
  { x, y }: ScreenPoint,
  { width, height }: Size,
  covers: readonly Rect[],
  edge: number,
): ScreenPoint & Readonly<{ turn: number | null }> => {
  const isSeen = (at: ScreenPoint, by: number) =>
    at.x >= edge &&
    at.x <= width - edge &&
    at.y >= edge &&
    at.y <= height - edge &&
    !covers.some((each) => isIn(at, widened(each, by)))
  if (isSeen({ x, y }, BESIDE)) return { x, y, turn: null }
  const wide = covers.map((each) => widened(each, edge))
  const within = (value: number, most: number) =>
    Math.max(edge, Math.min(most - edge, value))
  const inside = { x: within(x, width), y: within(y, height) }
  // Beside something that covers them, or in a corner of two
  const xs = [
    inside.x,
    ...wide.flatMap((each) => [each.x, each.x + each.width]),
  ]
  const ys = [
    inside.y,
    ...wide.flatMap((each) => [each.y, each.y + each.height]),
  ]
  const far = (at: ScreenPoint) => Math.hypot(at.x - x, at.y - y)
  const [best = inside] = xs
    .flatMap((x) => ys.map((y) => ({ x, y })))
    .filter((at) => isSeen(at, edge))
    .toSorted((one, other) => far(one) - far(other))
  return { ...best, turn: Math.atan2(y - best.y, x - best.x) }
}

/** Something written on the picture, by its middle. */
export type Label = ScreenPoint & Size & Readonly<{ id: string }>

const isOver = (one: Rect, other: Rect) =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height

/** By so many of its own heights something is moved to have room, the nearest first. */
const MOVES = [0, 1, -1, 2, -2]

/**
 * How far down each goes for all to be read, or null for one that has no room near where it
 * belongs. What matters more comes first in `labels`, and `marks` are never covered.
 */
export const laidOut = (
  labels: readonly Label[],
  marks: readonly Rect[],
): ReadonlyMap<string, number | null> => {
  const taken = [...marks]
  return new Map(
    labels.map(({ id, x, y, width, height }) => {
      for (const each of MOVES) {
        const by = each * height
        const at = { x: x - width / 2, y: y - height / 2 + by }
        const box = { ...at, width, height }
        if (taken.some((other) => isOver(box, other))) continue
        taken.push(box)
        return [id, by]
      }
      return [id, null]
    }),
  )
}
