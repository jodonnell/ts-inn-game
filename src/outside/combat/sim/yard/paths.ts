import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "./arena"
import { farBetween, meets, wayTo } from "./geometry"
import { nearby } from "./nearby"

/*
 * The way round what stands in an arena, in fields of a tile. For each field somebody can be
 * in, it is worked out once how far it is from there to all others, and then kept.
 */

const FIELD = 3200
/** So near the middle of a field one is in it, in units. */
const NEAR = 400

/** For so many fields it is kept how far it is to them. */
const KEPT = 600

type Grid = Readonly<{
  arena: Arena
  radius: number
  width: number
  height: number
  /** In which fields somebody that big can't stand. */
  isBlocked: readonly boolean[]
  /** The fields beside each, once it was asked for them. */
  besides: (readonly number[] | undefined)[]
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
    const [left, top] = [x - radius, y - radius]
    return nearby(arena.things, left, top, x + radius, y + radius).some(
      (thing) =>
        x > thing.x - radius &&
        x < thing.x + thing.width + radius &&
        y > thing.y - radius &&
        y < thing.y + thing.height + radius,
    )
  })
  const grid: Grid = {
    ...{ arena, radius, width, height, isBlocked },
    ...{ besides: [], far: new Map() },
  }
  grids.set(radius, grid)
  return grid
}

const fieldOf = ({ x, y }: Point, { width, height }: Grid) =>
  Math.min(height - 1, Math.max(0, Math.floor(y / FIELD))) * width +
  Math.min(width - 1, Math.max(0, Math.floor(x / FIELD)))

/** The fields beside one that one gets to from it. Not across the corner of a thing. */
const besides = (grid: Grid, at: number) =>
  (grid.besides[at] ??= besidesOf(grid, at))
const besidesOf = (
  { arena, radius, width, height, isBlocked }: Grid,
  at: number,
): readonly number[] => {
  const [x, y] = [at % width, Math.floor(at / width)]
  const isFree = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && !isBlocked[y * width + x]
  const found: number[] = []
  for (let dy = -1; dy <= 1; dy += 1)
    for (let dx = -1; dx <= 1; dx += 1) {
      if ((dx === 0 && dy === 0) || !isFree(x + dx, y + dy)) continue
      if (dx !== 0 && dy !== 0 && !(isFree(x + dx, y) && isFree(x, y + dy)))
        continue
      const to = (y + dy) * width + x + dx
      // A wall may be thinner than what is between two fields.
      if (
        isBlocked[at] ||
        isClear(arena, middleOf(at, width), middleOf(to, width), radius)
      )
        found.push(to)
    }
  return found
}

/** All fields near one that one can stand in: for who is pressed into a corner, in none of them. */
const around = ({ width, height, isBlocked }: Grid, at: number) => {
  const [x, y] = [at % width, Math.floor(at / width)]
  const found: number[] = []
  for (let ny = Math.max(0, y - 2); ny <= Math.min(height - 1, y + 2); ny += 1)
    for (let nx = Math.max(0, x - 2); nx <= Math.min(width - 1, x + 2); nx += 1)
      if (!isBlocked[ny * width + nx]) found.push(ny * width + nx)
  return found
}

const farFrom = (grid: Grid, goal: number): Int16Array => {
  const known = grid.far.get(goal)
  if (known) {
    // The last asked for is kept longest.
    grid.far.delete(goal)
    grid.far.set(goal, known)
    return known
  }
  if (grid.far.size >= KEPT)
    for (const oldest of grid.far.keys()) {
      grid.far.delete(oldest)
      break
    }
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

/**
 * The field to go to for a place: its own, unless nobody can stand in the middle of that, or
 * it has none beside it, as between an oven and a wall. Then it is the nearest from which one
 * gets there.
 */
const goalOf = (grid: Grid, to: Point): number => {
  const own = fieldOf(to, grid)
  const leads = (field: number) => besides(grid, field).length > 0
  if (!grid.isBlocked[own] && leads(own)) return own
  const near = around(grid, own)
    .filter(leads)
    .map((field) => ({ field, at: middleOf(field, grid.width) }))
    .map((each) => ({ ...each, far: farBetween(each.at, to) }))
    .toSorted((one, other) => one.far - other.far)
  const from = (wide: number) =>
    near.find(({ at }) => isClear(grid.arena, at, to, wide))?.field
  return from(grid.radius) ?? from(0) ?? own
}

/** Which way somebody that big sets out to get from one place to another. */
export const wayRound = (
  arena: Arena,
  from: Point,
  to: Point,
  radius: number,
): number => {
  if (isClear(arena, from, to, radius)) return wayTo(from, to)
  const grid = gridOf(arena, radius)
  const goal = goalOf(grid, to)
  const far = farFrom(grid, goal)
  const own = fieldOf(from, grid)
  if (own === goal) {
    // From the middle of it one gets there, and slides along what is in the way.
    const middle = middleOf(goal, grid.width)
    const isThere =
      isClear(arena, from, to, 0) || farBetween(from, middle) < NEAR
    return wayTo(from, isThere ? to : middle)
  }
  const nearestOf = (
    fields: readonly number[],
    wide: number,
    most = Infinity,
  ): Point | undefined => {
    let best: Readonly<{ steps: number; sum: number; at: Point }> | null = null
    for (const field of fields) {
      const steps = far[field]
      if (steps < 0 || steps > most) continue
      const at = middleOf(field, grid.width)
      // Of two as good, that which is nearer to where they want to get
      const sum = Math.hypot(at.x - to.x, at.y - to.y)
      const isBetter =
        !best || steps < best.steps || (steps === best.steps && sum < best.sum)
      if (isBetter && isClear(arena, from, at, wide)) best = { steps, sum, at }
    }
    return best?.at
  }
  const beside = besides(grid, own)
  const next =
    // Something thin, such as a lamp post, may stand between them and the next field. Then
    // they go to another, if it is no further from there.
    nearestOf(beside, radius, far[own] < 0 ? Infinity : far[own]) ??
    // The field beside a thin wall may be on the other side of it.
    nearestOf(beside, 0) ??
    nearestOf(around(grid, own), 0) ??
    to
  return wayTo(from, next)
}
