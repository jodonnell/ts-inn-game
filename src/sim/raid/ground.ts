import type { Point, Rect } from "../world"

/*
 * What stands where one goes out, kept by where it is: a town has hundreds of things, and
 * only few of them are near anybody.
 */

/** Any map can be gone out into that has these: that of the town does. */
export type Ground = Readonly<{
  size: Readonly<{ width: number; height: number }>
  /** One sees and shoots over what is low. */
  things: readonly (Rect & Readonly<{ low?: true }>)[]
  /** Houses, with their walls. */
  buildings?: readonly Readonly<{ area: Rect }>[]
}>

const FIELD = 4 * 3200
/** Nothing that is asked about reaches further out of a field than this. */
const AROUND = 3200

type Index = Readonly<{
  columns: number
  rows: number
  /** What is in each field or right beside it: all of it, and only what is tall. */
  all: readonly (readonly Rect[])[]
  tall: readonly (readonly Rect[])[]
}>
const INDEXES = new WeakMap<Ground, Index>()

const indexOf = (ground: Ground): Index => {
  const known = INDEXES.get(ground)
  if (known) return known
  const columns = Math.ceil(ground.size.width / FIELD)
  const rows = Math.ceil(ground.size.height / FIELD)
  const [all, tall] = [0, 1].map(() =>
    Array.from({ length: columns * rows }, (): Rect[] => []),
  )
  const within = (at: number, most: number) =>
    Math.max(0, Math.min(most - 1, Math.floor(at / FIELD)))
  for (const thing of ground.things) {
    const { x, y, width, height } = thing
    const right = within(x + width + AROUND, columns)
    const bottom = within(y + height + AROUND, rows)
    for (let row = within(y - AROUND, rows); row <= bottom; row += 1)
      for (let at = within(x - AROUND, columns); at <= right; at += 1) {
        all[row * columns + at].push(thing)
        if (!thing.low) tall[row * columns + at].push(thing)
      }
  }
  const index = { columns, rows, all, tall }
  INDEXES.set(ground, index)
  return index
}

/** Whether a straight line goes through a thing, or nearer by it than `wide`. */
const crosses = (
  from: Point,
  dx: number,
  dy: number,
  { x, y, width, height }: Rect,
  wide: number,
) => {
  let [enters, leaves] = [0, 1]
  const [left, right] = [x - wide - from.x, x + width + wide - from.x]
  if (dx === 0) {
    if (left >= 0 || right <= 0) return false
  } else {
    enters = Math.max(enters, (dx > 0 ? left : right) / dx)
    leaves = Math.min(leaves, (dx > 0 ? right : left) / dx)
  }
  const [top, bottom] = [y - wide - from.y, y + height + wide - from.y]
  if (dy === 0) {
    if (top >= 0 || bottom <= 0) return false
  } else {
    enters = Math.max(enters, (dy > 0 ? top : bottom) / dy)
    leaves = Math.min(leaves, (dy > 0 ? bottom : top) / dy)
  }
  return enters < leaves
}

/** Whether nothing stands between two places, for somebody or something that wide. */
export const isOpen = (
  ground: Ground,
  from: Point,
  to: Point,
  { wide = 0, isLowToo = false } = {},
): boolean => {
  const { columns, rows, all, tall } = indexOf(ground)
  const things = isLowToo ? all : tall
  const within = (at: number, most: number) =>
    Math.max(0, Math.min(most - 1, Math.floor(at / FIELD)))
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  const right = within(Math.max(from.x, to.x), columns)
  const bottom = within(Math.max(from.y, to.y), rows)
  for (let row = within(Math.min(from.y, to.y), rows); row <= bottom; row += 1)
    for (let at = within(Math.min(from.x, to.x), columns); at <= right; at += 1)
      for (const thing of things[row * columns + at])
        if (crosses(from, dx, dy, thing, wide)) return false
  return true
}

/** The house that a place is in, or null outside. */
export const houseAt = (
  { buildings }: Ground,
  { x, y }: Point,
): Rect | null => {
  if (!buildings) return null
  for (const { area } of buildings)
    if (
      x > area.x &&
      y > area.y &&
      x < area.x + area.width &&
      y < area.y + area.height
    )
      return area
  return null
}
