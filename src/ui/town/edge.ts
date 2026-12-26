/* Where the marks go for what is out of the window: at its edge, clear of what is written there. */

type Spot = Readonly<{ x: number; y: number }>
type Size = Readonly<{ width: number; height: number }>
export type Box = Readonly<{
  left: number
  top: number
  right: number
  bottom: number
}>

/** So far a mark with its word reaches from its middle, in CSS pixels. */
export const MARK = { x: 40, y: 34 } as const

const isUnder = ({ x, y }: Spot, box: Box) =>
  x + MARK.x > box.left &&
  x - MARK.x < box.right &&
  y + MARK.y > box.top &&
  y - MARK.y < box.bottom

/** How much of the way from the middle leads up to a box: nothing if the middle is in it. */
const shareUpTo = (box: Box, middle: Spot, way: Spot): number => {
  const enters = (from: number, by: number, low: number, high: number) =>
    by === 0 ? 0 : ((by > 0 ? low : high) - from) / by
  return Math.max(
    enters(middle.x, way.x, box.left - MARK.x, box.right + MARK.x),
    enters(middle.y, way.y, box.top - MARK.y, box.bottom + MARK.y),
  )
}

/**
 * Where the mark for a spot goes, on the line to it from the middle of the window, or null if
 * the spot itself is seen. What is written comes in boxes.
 */
export const atEdge = (
  spot: Spot,
  { width, height }: Size,
  written: readonly Box[],
): Spot | null => {
  const middle = { x: width / 2, y: height / 2 }
  const way = { x: spot.x - middle.x, y: spot.y - middle.y }
  const most = Math.min(
    (middle.x - MARK.x) / Math.max(1, Math.abs(way.x)),
    (middle.y - MARK.y) / Math.max(1, Math.abs(way.y)),
  )
  const at = (share: number): Spot => ({
    x: middle.x + way.x * share,
    y: middle.y + way.y * share,
  })
  if (most > 1 && !written.some((box) => isUnder(spot, box))) return null
  let share = Math.min(1, most)
  // From the outermost inwards: before one box there may be another.
  const boxes = written
    .map((box) => ({ box, upTo: shareUpTo(box, middle, way) }))
    .filter(({ upTo }) => upTo > 0)
    .toSorted((one, other) => other.upTo - one.upTo)
  for (const { box, upTo } of boxes)
    // A hair before it, as numbers are never quite exact
    if (isUnder(at(share), box)) share = Math.min(share, upTo) - 1e-6
  return at(share)
}
