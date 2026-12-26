import { Vector3, type BufferGeometry } from "three"
import {
  createCamera,
  flatten,
  HIDDEN_PER_HEIGHT,
} from "@/src/shared/render/camera"

/*
 * The outline of a thing as the camera sees it, worked out once: the camera never
 * turns, so it is the same wherever the thing is and however the view moves.
 */

/** How far out from a thing its outline goes, in tiles across the screen. */
export const OUTLINE_REACH = 0.28

/** About as fine as the sharpest screen draws it. */
const DOTS_PER_TILE = 64

const TO_CAMERA = createCamera().position.normalize()

/**
 * How much nearer to the camera the floor is for every tile further down the
 * screen, and a little more, for the outline to lie over it.
 */
const FLOOR_NEARS = { by: Math.SQRT2 * HIDDEN_PER_HEIGHT, more: 0.04 }

/** What an outline has at a spot of the screen. */
type Dot = Readonly<{
  /** How far from the thing it is, `OUTLINE_REACH` at most, and 0 on it. */
  away: number
  /** How far towards the camera the outline is there, in tiles. */
  depth: number
}>

export type Outline = Readonly<{
  /** Its left and top on the screen, as `flatten` has it, and its size. */
  left: number
  top: number
  width: number
  height: number
  /** So many dots across and down. */
  columns: number
  rows: number
  /** By rows from the top: see `Dot`. The depth of none is -Infinity. */
  away: Float32Array
  depth: Float32Array
  /** At a spot of the screen, in tiles. */
  at: (x: number, y: number) => Dot
}>

/** A corner of a triangle: across and down in dots, and towards the camera. */
type Corner = Readonly<{ x: number; y: number; depth: number }>

/** Goes over each dot of a triangle, and keeps how near the camera it is there if that is nearer. */
const fill = (
  thing: Float32Array,
  columns: number,
  a: Corner,
  b: Corner,
  c: Corner,
) => {
  const [acrossB, downB] = [b.x - a.x, b.y - a.y]
  const [acrossC, downC] = [c.x - a.x, c.y - a.y]
  const size = acrossB * downC - acrossC * downB
  if (Math.abs(size) < 1e-9) return
  const [nearerB, nearerC] = [b.depth - a.depth, c.depth - a.depth]
  const left = Math.ceil(Math.min(a.x, b.x, c.x))
  const right = Math.max(a.x, b.x, c.x)
  const bottom = Math.max(a.y, b.y, c.y)
  for (let y = Math.ceil(Math.min(a.y, b.y, c.y)); y <= bottom; y += 1) {
    const down = y - a.y
    for (let x = left; x <= right; x += 1) {
      const across = x - a.x
      const ofB = (across * downC - acrossC * down) / size
      const ofC = (acrossB * down - across * downB) / size
      if (ofB < 0 || ofC < 0 || ofB + ofC > 1) continue
      const at = y * columns + x
      const depth = a.depth + ofB * nearerB + ofC * nearerC
      if (depth > thing[at]) thing[at] = depth
    }
  }
}

/** The outline of a shape, where that stands. It leaves the shape as it is. */
export const outlineOf = (shape: BufferGeometry): Outline => {
  const places = shape.getAttribute("position")
  const { index } = shape
  const spot = new Vector3()
  const seen = Array.from({ length: places.count }, (_, i) => {
    spot.fromBufferAttribute(places, i)
    return { ...flatten(spot), depth: spot.dot(TO_CAMERA) }
  })
  const reach = Math.ceil(OUTLINE_REACH * DOTS_PER_TILE)
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { x, y } of seen) {
    ;[left, right] = [Math.min(left, x), Math.max(right, x)]
    ;[top, bottom] = [Math.min(top, y), Math.max(bottom, y)]
  }
  left -= (reach + 1) / DOTS_PER_TILE
  top -= (reach + 1) / DOTS_PER_TILE
  const columns = Math.ceil((right - left) * DOTS_PER_TILE) + reach + 2
  const rows = Math.ceil((bottom - top) * DOTS_PER_TILE) + reach + 2

  /** The thing itself: how near it is where it is seen. */
  const thing = new Float32Array(columns * rows).fill(-Infinity)
  const corner = (i: number): Corner => {
    const { x, y, depth } = seen[index ? index.getX(i) : i]
    return {
      ...{ x: (x - left) * DOTS_PER_TILE, y: (y - top) * DOTS_PER_TILE },
      depth,
    }
  }
  const { count } = index ?? places
  for (let i = 0; i < count; i += 3) {
    fill(thing, columns, corner(i), corner(i + 1), corner(i + 2))
  }

  // The nearest dot of the thing in each column first, and then along each row
  const up = new Int32Array(columns * rows).fill(-1)
  for (let column = 0; column < columns; column += 1) {
    for (const [first, by] of [
      [0, 1],
      [rows - 1, -1],
    ]) {
      let last = -1
      for (let row = first; row >= 0 && row < rows; row += by) {
        const at = row * columns + column
        if (thing[at] > -Infinity) last = row
        if (last < 0) continue
        const isNearer =
          up[at] < 0 || Math.abs(last - row) < Math.abs(up[at] - row)
        if (isNearer) up[at] = last
      }
    }
  }
  const away = new Float32Array(columns * rows).fill(OUTLINE_REACH)
  const depth = new Float32Array(columns * rows).fill(-Infinity)
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = row * columns + column
      let least = reach ** 2
      let nearest = -1
      const end = Math.min(columns - 1, column + reach)
      for (let x = Math.max(0, column - reach); x <= end; x += 1) {
        const from = up[row * columns + x]
        if (from < 0) continue
        const far = (x - column) ** 2 + (from - row) ** 2
        if (far >= least) continue
        least = far
        nearest = from * columns + x
      }
      if (nearest < 0) continue
      away[at] = Math.min(OUTLINE_REACH, Math.sqrt(least) / DOTS_PER_TILE)
      depth[at] = thing[nearest] + FLOOR_NEARS.by * away[at] + FLOOR_NEARS.more
    }
  }
  return {
    ...{ left, top, columns, rows, away, depth },
    ...{ width: columns / DOTS_PER_TILE, height: rows / DOTS_PER_TILE },
    at(x, y) {
      const column = Math.round((x - left) * DOTS_PER_TILE)
      const row = Math.round((y - top) * DOTS_PER_TILE)
      const isInside = column >= 0 && column < columns && row >= 0 && row < rows
      const dot = row * columns + column
      return isInside
        ? { away: away[dot], depth: depth[dot] }
        : { away: OUTLINE_REACH, depth: -Infinity }
    },
  }
}
