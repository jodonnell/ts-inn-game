import type { Point, Rect } from "@/src/shared/sim/places"

/*
 * What stands where one goes out, kept by where it is: a town has hundreds of things, and
 * only few of them are near anybody.
 */

/** Any map can be gone out into that has these: each arena does. */
export type Ground = Readonly<{
  size: Readonly<{ width: number; height: number }>
  /** All that stops who walks, */
  things: readonly Rect[]
  /** that of it which stops shots too, if not all does, */
  stops?: readonly Rect[]
  /** and what one can't see through or over, if that isn't the same. */
  sight?: readonly Rect[]
  /** Houses, with their walls. */
  houses?: readonly Rect[]
}>

const FIELD = 4 * 3200
/** Nothing that is asked about reaches further out of a field than this. */
const AROUND = 3200

type Index = Readonly<{
  columns: number
  rows: number
  /** What is in each field or right beside it. */
  fields: readonly (readonly Rect[])[]
}>
const INDEXES = new WeakMap<readonly Rect[], Index>()

const indexOf = (
  things: readonly Rect[],
  { width: wide, height: high }: Ground["size"],
): Index => {
  const known = INDEXES.get(things)
  if (known) return known
  const columns = Math.ceil(wide / FIELD)
  const rows = Math.ceil(high / FIELD)
  const fields = Array.from({ length: columns * rows }, (): Rect[] => [])
  const within = (at: number, most: number) =>
    Math.max(0, Math.min(most - 1, Math.floor(at / FIELD)))
  for (const thing of things) {
    const { x, y, width, height } = thing
    const right = within(x + width + AROUND, columns)
    const bottom = within(y + height + AROUND, rows)
    for (let row = within(y - AROUND, rows); row <= bottom; row += 1)
      for (let at = within(x - AROUND, columns); at <= right; at += 1)
        fields[row * columns + at].push(thing)
  }
  const index = { columns, rows, fields }
  INDEXES.set(things, index)
  return index
}

/** Whether a straight line goes through a thing. */
const crosses = (
  from: Point,
  dx: number,
  dy: number,
  { x, y, width, height }: Rect,
) => {
  let [enters, leaves] = [0, 1]
  const [left, right] = [x - from.x, x + width - from.x]
  if (dx === 0) {
    if (left >= 0 || right <= 0) return false
  } else {
    enters = Math.max(enters, (dx > 0 ? left : right) / dx)
    leaves = Math.min(leaves, (dx > 0 ? right : left) / dx)
  }
  const [top, bottom] = [y - from.y, y + height - from.y]
  if (dy === 0) {
    if (top >= 0 || bottom <= 0) return false
  } else {
    enters = Math.max(enters, (dy > 0 ? top : bottom) / dy)
    leaves = Math.min(leaves, (dy > 0 ? bottom : top) / dy)
  }
  return enters < leaves
}

/** All that one can't see through or over. */
export const blindsIn = ({ things, sight }: Ground) => sight ?? things

/** Whether one could see from one place to another. */
export const isOpen = (ground: Ground, from: Point, to: Point): boolean => {
  const { columns, rows, fields } = indexOf(blindsIn(ground), ground.size)
  const within = (at: number, most: number) =>
    Math.max(0, Math.min(most - 1, Math.floor(at / FIELD)))
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  const right = within(Math.max(from.x, to.x), columns)
  const bottom = within(Math.max(from.y, to.y), rows)
  for (let row = within(Math.min(from.y, to.y), rows); row <= bottom; row += 1)
    for (let at = within(Math.min(from.x, to.x), columns); at <= right; at += 1)
      for (const thing of fields[row * columns + at])
        if (crosses(from, dx, dy, thing)) return false
  return true
}

/** All that blocks sight and reaches into a square of this size around a place, and more. */
export const blindsNear = (
  ground: Ground,
  { x, y }: Point,
  reach: number,
): ReadonlySet<Rect> => {
  const { columns, rows, fields } = indexOf(blindsIn(ground), ground.size)
  const within = (at: number, most: number) =>
    Math.max(0, Math.min(most - 1, Math.floor(at / FIELD)))
  const found = new Set<Rect>()
  const [right, bottom] = [within(x + reach, columns), within(y + reach, rows)]
  for (let row = within(y - reach, rows); row <= bottom; row += 1)
    for (let at = within(x - reach, columns); at <= right; at += 1)
      for (const thing of fields[row * columns + at]) found.add(thing)
  return found
}

/** The house that a place is in, or null outside. */
export const houseAt = ({ houses }: Ground, { x, y }: Point): Rect | null => {
  if (!houses) return null
  for (const area of houses)
    if (
      x > area.x &&
      y > area.y &&
      x < area.x + area.width &&
      y < area.y + area.height
    )
      return area
  return null
}
