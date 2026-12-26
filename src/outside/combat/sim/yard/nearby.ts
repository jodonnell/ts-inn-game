import type { Rect } from "@/src/shared/sim/places"

/*
 * What stands near a place, without going through all that there is: a town has a thousand
 * things. It is worked out once for each list of them, by squares, and then kept.
 */

/** With no more than this, it is quicker to go through all. */
const FEW = 24
/** How wide a square is. */
const SQUARE = 4 * 3200

type Squares = Readonly<{ width: number; all: readonly Rect[][] }>
const KNOWN = new WeakMap<readonly Rect[], Squares>()

const squareOf = (at: number) => Math.max(0, Math.floor(at / SQUARE))

const squaresOf = (things: readonly Rect[]): Squares => {
  const known = KNOWN.get(things)
  if (known) return known
  let [right, bottom] = [0, 0]
  for (const { x, y, width, height } of things) {
    right = Math.max(right, x + width)
    bottom = Math.max(bottom, y + height)
  }
  const width = squareOf(right) + 1
  const all = Array.from(
    { length: width * (squareOf(bottom) + 1) },
    (): Rect[] => [],
  )
  for (const thing of things)
    for (let y = squareOf(thing.y); y <= squareOf(thing.y + thing.height); y++)
      for (let x = squareOf(thing.x); x <= squareOf(thing.x + thing.width); x++)
        all[y * width + x].push(thing)
  const squares = { width, all }
  KNOWN.set(things, squares)
  return squares
}

const NONE: readonly Rect[] = []

/** All things that reach into this box, and some more. One may be there twice. */
export const nearby = (
  things: readonly Rect[],
  left: number,
  top: number,
  right: number,
  bottom: number,
): readonly Rect[] => {
  if (things.length <= FEW) return things
  const { width, all } = squaresOf(things)
  const [first, last] = [squareOf(left), Math.min(width - 1, squareOf(right))]
  const [high, low] = [squareOf(top), squareOf(bottom)]
  if (first === last && high === low) return all[high * width + first] ?? NONE
  const found: Rect[] = []
  for (let y = high; y <= low; y += 1)
    for (let x = first; x <= last; x += 1) {
      const square = all[y * width + x]
      if (square) for (const thing of square) found.push(thing)
    }
  return found
}
