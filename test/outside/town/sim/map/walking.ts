import { slide } from "@/src/outside/combat/sim/yard/geometry"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import type { Point } from "@/src/shared/sim/places"

/* Who can get where in the town, on a grid much finer than a body is. */

export const TILE = 3200
const FINE = TILE / 4

/** All that somebody this big can walk to from a place, and how far it is, in tiles. */
export const walkedFrom = (arena: Arena, from: Point, radius: number) => {
  const columns = Math.floor(arena.size.width / FINE)
  const rows = Math.floor(arena.size.height / FINE)
  const blocked = new Uint8Array(columns * rows)
  for (const { x, y, width, height } of arena.things) {
    const first = Math.floor((x - radius) / FINE) + 1
    const last = Math.ceil((x + width + radius) / FINE) - 1
    const top = Math.floor((y - radius) / FINE) + 1
    const bottom = Math.ceil((y + height + radius) / FINE) - 1
    for (let row = Math.max(0, top); row <= Math.min(rows - 1, bottom); row++)
      for (let at = Math.max(0, first); at <= Math.min(columns - 1, last); at++)
        blocked[row * columns + at] = 1
  }
  const cellOf = ({ x, y }: Point) =>
    Math.round(y / FINE) * columns + Math.round(x / FINE)
  const far = new Float32Array(columns * rows).fill(-1)
  far[cellOf(from)] = 0
  const next = [cellOf(from)]
  for (const at of next)
    for (const by of [1, -1, columns, -columns]) {
      const to = at + by
      if (blocked[to] || far[to] >= 0) continue
      far[to] = far[at] + FINE / TILE
      next.push(to)
    }
  /** Of the few spots round a place, for one that lies between two of the grid. */
  const farTo = ({ x, y }: Point) =>
    Math.max(
      ...[0, FINE / 2, -FINE / 2].flatMap((dx) =>
        [0, FINE / 2, -FINE / 2].map(
          (dy) => far[cellOf({ x: x + dx, y: y + dy })],
        ),
      ),
    )
  return {
    farTo,
    isReached: (at: Point) => farTo(at) >= 0,
    /** All there are, as places. */
    all: () =>
      next.map((at) => ({
        x: (at % columns) * FINE,
        y: Math.floor(at / columns) * FINE,
      })),
  }
}

/** Whether somebody this big can stand there. */
export const isFree = (arena: Arena, at: Point, radius: number) =>
  arena.things.every(
    ({ x, y, width, height }) =>
      at.x <= x - radius ||
      at.y <= y - radius ||
      at.x >= x + width + radius ||
      at.y >= y + height + radius,
  )

/** Walks by `wayOf` until they are near a place. How many steps it took, or null. */
export const walks = (
  arena: Arena,
  from: Point,
  to: Point,
  by: (at: Point) => Point,
  radius: number,
  most: number,
) => {
  let at = from
  for (let step = 0; step < most; step += 1) {
    if (Math.hypot(at.x - to.x, at.y - to.y) < TILE) return step
    at = slide(arena, at, by(at), radius)
  }
  return null
}
