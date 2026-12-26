import type { Config } from "./config"
import type { PlayerInput } from "./input"
import { acrossStairs } from "./stairs"
import type { GameState, Player } from "./state"
import type { Point, Rect, RoomMap, World } from "./world"

/*
 * A step goes along x first and then along y, each up to the first wall in the
 * way. So nobody jumps over a wall or a corner, and someone pushing diagonally
 * into a wall slides along it. Touching a wall counts as hitting it: the closest
 * a body gets is one unit away.
 */

/** Where a place's x, or its y, is too close to a wall: between these two. */
type Span = Readonly<{ from: number; to: number }>

const spanAround = (start: number, size: number, config: Config): Span => ({
  from: start - config.playerHalfSize - 1,
  to: start + size + config.playerHalfSize + 1,
})

const isWithin = (value: number, { from, to }: Span) =>
  value > from && value < to

type Blocked = Readonly<{ x: Span; y: Span }>

const spansOf = (rects: readonly Rect[], config: Config): Blocked[] =>
  rects.map((rect) => ({
    x: spanAround(rect.x, rect.width, config),
    y: spanAround(rect.y, rect.height, config),
  }))

/** Everything in a room that blocks walking. */
const blockedSpans = (room: RoomMap, config: Config) =>
  spansOf([...room.walls, ...room.furniture, ...room.fixtures], config)

/** What is left of a rectangle with a hole cut out of it: up to four pieces. */
export const cut = (rect: Rect, hole: Rect): Rect[] => {
  const [left, right] = [
    Math.max(rect.x, hole.x),
    Math.min(rect.x + rect.width, hole.x + hole.width),
  ]
  const [top, bottom] = [
    Math.max(rect.y, hole.y),
    Math.min(rect.y + rect.height, hole.y + hole.height),
  ]
  if (left >= right || top >= bottom) return [rect]
  const end = { x: rect.x + rect.width, y: rect.y + rect.height }
  return [
    { ...rect, height: top - rect.y },
    { ...rect, y: bottom, height: end.y - bottom },
    { x: rect.x, y: top, width: left - rect.x, height: bottom - top },
    { x: right, y: top, width: end.x - right, height: bottom - top },
  ].filter(({ width, height }) => width > 0 && height > 0)
}

/** A square of the map this wide knows all that can be in the way of who is in it, in tiles */
const SQUARE = 8
/** As far around it as anybody gets in a step, with what they take up themselves, in tiles */
const AROUND = 3

/** What is in or around a square of the map: solid, unless a doorway through it is open. */
type Square = Readonly<{
  walls: readonly Rect[]
  things: readonly Rect[]
  doorways: readonly Readonly<{ id: string; doorway: Rect }>[]
  /** What blocks walking there, by which of those doors are open. */
  spans: Map<string, ReturnType<typeof spansOf>>
}>

/**
 * By world and square, worked out as somebody gets there. So a step takes as long in a big
 * inn as in a small one.
 */
const known = new WeakMap<World, Map<string, Square>>()

const squareFrom = (
  world: World,
  left: number,
  top: number,
  { unitsPerTile }: Config,
): Square => {
  const [size, around] = [SQUARE * unitsPerTile, AROUND * unitsPerTile]
  const isBy = ({ x, y, width, height }: Rect) =>
    x < (left + 1) * size + around &&
    x + width > left * size - around &&
    y < (top + 1) * size + around &&
    y + height > top * size - around
  const rooms = Object.values(world.rooms)
  return {
    walls: rooms.flatMap(({ walls }) => walls.filter(isBy)),
    things: rooms.flatMap(({ furniture, fixtures }) =>
      [...furniture, ...fixtures].filter(isBy),
    ),
    doorways: rooms.flatMap(({ doors }) =>
      doors.flatMap(({ id, doorway }) =>
        doorway && isBy(doorway) ? [{ id, doorway }] : [],
      ),
    ),
    spans: new Map(),
  }
}

/** What blocks walking near a place, as it is with these doors open. */
const blockedNear = (
  world: World,
  doors: GameState["doors"],
  { x, y }: Point,
  config: Config,
) => {
  const size = SQUARE * config.unitsPerTile
  const [left, top] = [Math.floor(x / size), Math.floor(y / size)]
  const squares = known.get(world) ?? new Map<string, Square>()
  known.set(world, squares)
  const at = `${left} ${top}`
  const square = squares.get(at) ?? squareFrom(world, left, top, config)
  squares.set(at, square)
  let key = `${config.playerHalfSize}`
  for (const { id } of square.doorways) if (doors[id]) key += ` ${id}`
  const before = square.spans.get(key)
  if (before) return before
  const gaps = square.doorways.filter(({ id }) => doors[id])
  const walls = square.walls.flatMap((wall) =>
    gaps.reduce<Rect[]>(
      (pieces, { doorway }) => pieces.flatMap((each) => cut(each, doorway)),
      [wall],
    ),
  )
  const spans = spansOf([...walls, ...square.things], config)
  square.spans.set(key, spans)
  return spans
}

/** Whether a player at this spot would be in or against something solid. */
export const isStuck = ({ x, y }: Point, room: RoomMap, config: Config) =>
  blockedSpans(room, config).some(
    (wall) => isWithin(x, wall.x) && isWithin(y, wall.y),
  )

/**
 * Whether a player at this spot would be in or against something solid in the
 * inn, with these doors open: the doorway of an open door is no wall.
 */
export const isStuckIn = (
  world: World,
  doors: GameState["doors"],
  { x, y }: Point,
  config: Config,
) =>
  blockedNear(world, doors, { x, y }, config).some(
    (wall) => isWithin(x, wall.x) && isWithin(y, wall.y),
  )

/** Where a walk along one axis ends, by what is solid on the line it goes along. */
const walkAxis = (
  { x, y }: Point,
  axis: "x" | "y",
  change: number,
  blocked: readonly Blocked[],
) => {
  const [start, line, across] =
    axis === "x" ? ([x, y, "y"] as const) : ([y, x, "x"] as const)
  if (change === 0) return start
  let end = start + change
  for (const wall of blocked) {
    if (!isWithin(line, wall[across])) continue
    const { from, to } = wall[axis]
    // Someone already inside a span stays where they are.
    if (change > 0 && start < to) end = Math.min(end, Math.max(start, from))
    if (change < 0 && start > from) end = Math.max(end, Math.min(start, to))
  }
  return end
}

/**
 * The player after one step of walking. The walls of every room are in the way,
 * but for the doorways of open doors. Past the middle of stairs they are on the next floor.
 */
export const walk = (
  world: World,
  doors: GameState["doors"],
  player: Player,
  { moveX, moveY }: PlayerInput,
  config: Config,
): Player => {
  if (moveX === 0 && moveY === 0) return player
  const isDiagonal = moveX !== 0 && moveY !== 0
  const distance = Math.round(
    config.playerSpeed * (isDiagonal ? Math.SQRT1_2 : 1),
  )
  const { place } = player
  const blocked = blockedNear(world, doors, place, config)
  const x = walkAxis(place, "x", moveX * distance, blocked)
  const y = walkAxis({ x, y: place.y }, "y", moveY * distance, blocked)
  return x === place.x && y === place.y
    ? player
    : { ...player, place: acrossStairs(world, { ...place, x, y }) }
}
