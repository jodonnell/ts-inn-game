import type { Config } from "./config"
import type { PlayerInput } from "./input"
import type { Player } from "./state"
import { roomAt, type Point, type RoomMap, type World } from "./world"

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

/** Everything in a room that blocks walking. */
const blockedSpans = (room: RoomMap, config: Config) =>
  [...room.walls, ...room.furniture, ...room.fixtures].map((rect) => ({
    x: spanAround(rect.x, rect.width, config),
    y: spanAround(rect.y, rect.height, config),
  }))

/** Whether a player at this spot would be in or against something solid. */
export const isStuck = ({ x, y }: Point, room: RoomMap, config: Config) =>
  blockedSpans(room, config).some(
    (wall) => isWithin(x, wall.x) && isWithin(y, wall.y),
  )

/** Where a walk along one axis ends, given the spans that lie across it. */
const walkAxis = (start: number, change: number, spans: readonly Span[]) =>
  spans.reduce((end, { from, to }) => {
    // Someone already inside a span stays where they are.
    if (change > 0 && start < to) return Math.min(end, Math.max(start, from))
    if (change < 0 && start > from) return Math.max(end, Math.min(start, to))
    return end
  }, start + change)

/** The player after one step of walking. */
export const walk = (
  world: World,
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
  const blocked = blockedSpans(world.rooms[roomAt(world, place)], config)
  const x = walkAxis(
    place.x,
    moveX * distance,
    blocked.filter((wall) => isWithin(place.y, wall.y)).map((wall) => wall.x),
  )
  const y = walkAxis(
    place.y,
    moveY * distance,
    blocked.filter((wall) => isWithin(x, wall.x)).map((wall) => wall.y),
  )
  return x === place.x && y === place.y
    ? player
    : { ...player, place: { ...place, x, y } }
}
