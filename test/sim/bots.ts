import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { isInReach } from "@/src/sim/reach"
import { innWorld as inn } from "@/src/sim/rooms"
import { floorOf } from "@/src/sim/scurrying"
import type { GameState } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { isStuckIn } from "@/src/sim/walking"
import { insideFrontDoor } from "@/src/sim/ways"
import { roomAt, type Place, distance } from "@/src/sim/world"

/* How a player walks about the inn as it is, and drives a mouse out of it. */

export const { stepsPerSecond: SECOND, unitsPerTile: TILE } = CONFIG
export const FLOOR = floorOf(inn, CONFIG)
export const DOOR = frontDoorOf(inn)!
export const INSIDE = insideFrontDoor(inn)!

/** How far off a spot they are still on it. */
const NEAR_ENOUGH = TILE / 5
const sideOf = (from: number, to: number, nearEnough: number) =>
  (Math.abs(to - from) < nearEnough ? 0 : Math.sign(to - from)) as -1 | 0 | 1
const straight = (
  from: Place,
  to: Place,
  nearEnough = NEAR_ENOUGH,
): PlayerInput => ({
  ...NO_INPUT,
  moveX: sideOf(from.x, to.x, nearEnough),
  moveY: sideOf(from.y, to.y, nearEnough),
})
/** Where a person fits, who is wider than a mouse: by the number of each cell. */
export const OPEN = Object.fromEntries(
  Object.values(inn.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true] as const),
  ),
)
const FITS = FLOOR.cells.map(({ at }) => !isStuckIn(inn, OPEN, at, CONFIG))
/** How many cells every other is from a place, and where one comes from to it. */
export const waysFrom = (
  doors: GameState["doors"],
  place: Place,
  /** Whether a cell is to be kept clear of. */
  isShunned: (at: Place) => boolean = () => false,
) => {
  const start = FLOOR.cellAt(place)
  const from = new Map([[start, start]])
  const far = new Map([[start, 0]])
  const next = [start]
  for (const cell of next)
    for (const { to } of FLOOR.beside[cell]) {
      const { door } = FLOOR.cells[to]
      if (from.has(to) || !FITS[to] || (door && !doors[door])) continue
      if (isShunned(FLOOR.cells[to].at)) continue
      from.set(to, cell)
      far.set(to, far.get(cell)! + 1)
      next.push(to)
    }
  return { from, far, cells: next }
}
/** One step along the way to a cell. */
export const stepTo = (
  place: Place,
  { from }: ReturnType<typeof waysFrom>,
  end: number,
  /** Less for who walks and is to get round corners that stand close to their way. */
  nearEnough = NEAR_ENOUGH,
): PlayerInput => {
  if (!from.has(end)) return NO_INPUT
  const way = [end]
  while (from.get(way[0]) !== way[0]) way.unshift(from.get(way[0])!)
  const next = way.slice(1).find((cell) => {
    const { moveX, moveY } = straight(place, FLOOR.cells[cell].at, nearEnough)
    return moveX !== 0 || moveY !== 0
  })
  return next === undefined
    ? NO_INPUT
    : straight(place, FLOOR.cells[next].at, nearEnough)
}
/** The cell nearest to a place, of those one gets to. */
const cellBy = (ways: ReturnType<typeof waysFrom>, to: Place): number =>
  ways.cells.reduce((best, cell) =>
    distance(FLOOR.cells[cell].at, to) < distance(FLOOR.cells[best].at, to)
      ? cell
      : best,
  )
/** A step to a place, opening the doors on the way: in a run, if they aren't too tired. */
const goInto = (
  state: GameState,
  to: Place,
  isShunned?: (at: Place) => boolean,
): PlayerInput => {
  const [{ place }] = state.players
  const ways = waysFrom(OPEN, place, isShunned)
  const end = cellBy(ways, to)
  const go = stepTo(place, ways, end)
  const shut = Object.values(inn.rooms)
    .flatMap(({ doors }) => doors)
    .find(
      ({ id, doorway }) =>
        !state.doors[id] &&
        doorway &&
        isInReach(place, doorway, CONFIG) &&
        isOnWay(ways, end, id),
    )
  return shut
    ? { ...NO_INPUT, interactPressed: state.step % 10 === 0 }
    : { ...go, runs: true }
}
const isOnWay = (
  { from }: ReturnType<typeof waysFrom>,
  end: number,
  door: string,
) => {
  for (let at = end; from.has(at); at = from.get(at)!) {
    if (FLOOR.cells[at].door === door) return true
    if (from.get(at) === at) return false
  }
  return false
}

/** Round the mouse to its far side from the way out, and then at it. */
export const drives = (state: GameState, mouse: Place): PlayerInput => {
  const [{ place }] = state.players
  const { doors } = state
  if (!doors[DOOR.id]) return goInto(state, INSIDE)
  const out =
    roomAt(inn, mouse) === roomAt(inn, inn.desk)
      ? INSIDE
      : inn.rooms[roomAt(inn, inn.desk)].markers[
          inn.rooms[roomAt(inn, mouse)].doors.find(
            ({ to }) => to.room === roomAt(inn, inn.desk),
          )?.to.marker ?? ""
        ]
  if (!out) return goInto(state, mouse)
  const long = Math.max(1, distance(mouse, out))
  const [x, y] = [(mouse.x - out.x) / long, (mouse.y - out.y) / long]
  const behind = (place.x - mouse.x) * x + (place.y - mouse.y) * y
  if (behind > TILE / 2) return goInto(state, mouse)
  const beyond = { x: mouse.x + 3 * TILE * x, y: mouse.y + 3 * TILE * y }
  const input = goInto(state, beyond, (at) => distance(at, mouse) < 3 * TILE)
  return input.moveX === 0 && input.moveY === 0 && !input.interactPressed
    ? goInto(state, mouse)
    : input
}
