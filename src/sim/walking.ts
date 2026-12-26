import type { Config } from "./config"
import type { PlayerInput } from "./input"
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

/**
 * What blocks walking by where it is, in strips of the inn along each axis. A step asks only
 * for what is in its own strip, so that it takes no longer in a bigger inn.
 */
type Strips = Readonly<{ x: Strip; y: Strip }>
type Strip = ReadonlyMap<number, readonly Blocked[]>
const STRIP = 2048
const stripAt = (value: number) => Math.floor(value / STRIP)

const stripsOf = (all: readonly Blocked[]): Strips => {
  const along = (axis: "x" | "y"): Strip => {
    const strips = new Map<number, Blocked[]>()
    for (const wall of all) {
      const { from, to } = wall[axis]
      for (let at = stripAt(from); at <= stripAt(to); at += 1) {
        const strip = strips.get(at)
        if (strip) strip.push(wall)
        else strips.set(at, [wall])
      }
    }
    return strips
  }
  return { x: along("x"), y: along("y") }
}

/** Everything in a room that blocks walking. */
const blockedSpans = (room: RoomMap, config: Config) =>
  spansOf([...room.walls, ...room.furniture, ...room.fixtures], config)

/** What is left of a rectangle with a hole cut out of it: up to four pieces. */
const cut = (rect: Rect, hole: Rect): Rect[] => {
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

/** What blocks walking anywhere in the inn, as it is with these doors open. */
const spansFor = (world: World, doors: GameState["doors"], config: Config) => {
  const rooms = Object.values(world.rooms)
  const gaps = rooms.flatMap((room) =>
    room.doors.flatMap(({ id, doorway }) =>
      doorway && doors[id] ? [doorway] : [],
    ),
  )
  const walls = rooms
    .flatMap((room) => room.walls)
    .flatMap((wall) =>
      gaps.reduce<Rect[]>(
        (pieces, gap) => pieces.flatMap((each) => cut(each, gap)),
        [wall],
      ),
    )
  const things = rooms.flatMap((room) => [...room.furniture, ...room.fixtures])
  return stripsOf(spansOf([...walls, ...things], config))
}

/** By world, and then by which doors are open: it is the same every step. */
const known = new WeakMap<World, Map<string, Strips>>()

/**
 * What was found last for these very doors. They are never written to, and stay
 * the same ones until one opens or closes, so mostly there is nothing to look up.
 */
const lastFor = new WeakMap<
  GameState["doors"],
  Readonly<{ world: World; config: Config; spans: Strips }>
>()

const blockedIn = (world: World, doors: GameState["doors"], config: Config) => {
  const last = lastFor.get(doors)
  if (last?.world === world && last.config === config) return last.spans
  const byDoors = known.get(world) ?? new Map<string, Strips>()
  known.set(world, byDoors)
  const key = `${config.playerHalfSize} ${Object.keys(doors)
    .filter((id) => doors[id])
    .join()}`
  const spans = byDoors.get(key) ?? spansFor(world, doors, config)
  byDoors.set(key, spans)
  lastFor.set(doors, { world, config, spans })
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
  (blockedIn(world, doors, config).x.get(stripAt(x)) ?? []).some(
    (wall) => isWithin(x, wall.x) && isWithin(y, wall.y),
  )

/** Where a walk along one axis ends, by what is solid on the line it goes along. */
const walkAxis = (
  { x, y }: Point,
  axis: "x" | "y",
  change: number,
  blocked: Strips,
) => {
  const [start, line, across] =
    axis === "x" ? ([x, y, "y"] as const) : ([y, x, "x"] as const)
  if (change === 0) return start
  let end = start + change
  for (const wall of blocked[across].get(stripAt(line)) ?? []) {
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
 * but for the doorways of open doors.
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
  const blocked = blockedIn(world, doors, config)
  const x = walkAxis(place, "x", moveX * distance, blocked)
  const y = walkAxis({ x, y: place.y }, "y", moveY * distance, blocked)
  return x === place.x && y === place.y
    ? player
    : { ...player, place: { ...place, x, y } }
}
