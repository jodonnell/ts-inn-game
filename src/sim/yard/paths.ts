import type { Point } from "../world"
import type { Arena } from "./arena"
import { meets, wayTo } from "./geometry"

/*
 * The way round what stands in an arena, in fields of a tile. For each field somebody can be
 * in, it is worked out once how far it is from there to all others, and then kept.
 */

const FIELD = 3200

type Grid = Readonly<{
  width: number
  height: number
  /** In which fields somebody that big can't stand. */
  isBlocked: readonly boolean[]
  /** How far it is from everywhere to a field, by the number of that. */
  far: Map<number, Int16Array>
}>
const GRIDS = new WeakMap<Arena, Map<number, Grid>>()

const middleOf = (at: number, width: number): Point => ({
  x: ((at % width) + 0.5) * FIELD,
  y: (Math.floor(at / width) + 0.5) * FIELD,
})

const gridOf = (arena: Arena, radius: number): Grid => {
  const grids = GRIDS.get(arena) ?? new Map<number, Grid>()
  GRIDS.set(arena, grids)
  const known = grids.get(radius)
  if (known) return known
  const width = Math.ceil(arena.size.width / FIELD)
  const height = Math.ceil(arena.size.height / FIELD)
  const isBlocked = Array.from({ length: width * height }, (_, at) => {
    const { x, y } = middleOf(at, width)
    return arena.things.some(
      (thing) =>
        x > thing.x - radius &&
        x < thing.x + thing.width + radius &&
        y > thing.y - radius &&
        y < thing.y + thing.height + radius,
    )
  })
  const grid = { width, height, isBlocked, far: new Map() }
  grids.set(radius, grid)
  return grid
}

const fieldOf = ({ x, y }: Point, { width, height }: Grid) =>
  Math.min(height - 1, Math.max(0, Math.floor(y / FIELD))) * width +
  Math.min(width - 1, Math.max(0, Math.floor(x / FIELD)))

/** The fields beside one that one gets to from it. Not across the corner of a thing. */
const besides = ({ width, height, isBlocked }: Grid, at: number) => {
  const [x, y] = [at % width, Math.floor(at / width)]
  const isFree = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && !isBlocked[y * width + x]
  const found: number[] = []
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((dx === 0 && dy === 0) || !isFree(x + dx, y + dy)) continue
      if (dx !== 0 && dy !== 0 && !(isFree(x + dx, y) && isFree(x, y + dy)))
        continue
      found.push((y + dy) * width + x + dx)
    }
  return found
}

const farFrom = (grid: Grid, goal: number): Int16Array => {
  const known = grid.far.get(goal)
  if (known) return known
  const far = new Int16Array(grid.isBlocked.length).fill(-1)
  far[goal] = 0
  const next = [goal]
  for (const at of next)
    for (const beside of besides(grid, at))
      if (far[beside] < 0) {
        far[beside] = far[at] + 1
        next.push(beside)
      }
  grid.far.set(goal, far)
  return far
}

/** Whether nothing stands between two, for somebody or something that wide. */
export const isClear = (arena: Arena, from: Point, to: Point, wide: number) =>
  meets(from, to, arena.things, wide) === null

/** Which way somebody that big sets out to get from one place to another. */
export const wayRound = (
  arena: Arena,
  from: Point,
  to: Point,
  radius: number,
): number => {
  if (isClear(arena, from, to, radius)) return wayTo(from, to)
  const grid = gridOf(arena, radius)
  const far = farFrom(grid, fieldOf(to, grid))
  let best: Readonly<{ steps: number; sum: number; at: Point }> | null = null
  for (const beside of besides(grid, fieldOf(from, grid))) {
    if (far[beside] < 0) continue
    const at = middleOf(beside, grid.width)
    // Of two as good, that which is nearer to where they want to get
    const sum = Math.hypot(at.x - to.x, at.y - to.y)
    const steps = far[beside]
    if (!best || steps < best.steps || (steps === best.steps && sum < best.sum))
      best = { steps, sum, at }
  }
  return wayTo(from, best?.at ?? to)
}
