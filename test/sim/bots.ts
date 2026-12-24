import { CONFIG } from "@/src/sim/config"
import { isLooseGoose } from "@/src/sim/goose"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { jobsIn } from "@/src/sim/jobs"
import { isLoose } from "@/src/sim/mice"
import { isInReach } from "@/src/sim/reach"
import { innWorld as inn } from "@/src/sim/rooms"
import { distance, floorOf } from "@/src/sim/scurrying"
import type { GameState, Goose } from "@/src/sim/state"
import { frontDoorOf } from "@/src/sim/visitor"
import { isStuckIn } from "@/src/sim/walking"
import { insideFrontDoor } from "@/src/sim/ways"
import { isInStreet, middleOf, roomAt, type Place } from "@/src/sim/world"

/*
 * How some kinds of players play against the goose, and against all that comes with it,
 * each alone and in the inn as it is.
 */

export const { stepsPerSecond: SECOND, unitsPerTile: TILE } = CONFIG
export const FLOOR = floorOf(inn, CONFIG)
export const DOOR = frontDoorOf(inn)!
const STREET = inn.rooms[DOOR.to.room]
/** A step to the side of it, in reach of the door from outside. */
const OUTSIDE = STREET.markers[DOOR.to.marker]
export const INSIDE = insideFrontDoor(inn)!

export type Bot = (state: GameState, seed: number) => PlayerInput
const sideOf = (from: number, to: number) =>
  (Math.abs(to - from) < TILE / 5 ? 0 : Math.sign(to - from)) as -1 | 0 | 1
const straight = (from: Place, to: Place): PlayerInput => ({
  ...NO_INPUT,
  moveX: sideOf(from.x, to.x),
  moveY: sideOf(from.y, to.y),
})
/** Where a person fits, who is wider than a goose: by the number of each cell. */
const OPEN = Object.fromEntries(
  Object.values(inn.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true] as const),
  ),
)
export const FITS = FLOOR.cells.map(
  ({ at }) => !isStuckIn(inn, OPEN, at, CONFIG),
)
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
): PlayerInput => {
  if (!from.has(end)) return NO_INPUT
  const way = [end]
  while (from.get(way[0]) !== way[0]) way.unshift(from.get(way[0])!)
  const next = way.slice(1).find((cell) => {
    const { moveX, moveY } = straight(place, FLOOR.cells[cell].at)
    return moveX !== 0 || moveY !== 0
  })
  return next === undefined ? NO_INPUT : straight(place, FLOOR.cells[next].at)
}
/** The same to a place, through open doors only. */
export const goTo = (state: GameState, to: Place): PlayerInput => {
  const { place } = state.players[0]
  return stepTo(place, waysFrom(state.doors, place), FLOOR.cellAt(to))
}
/** To wherever is far from it, of what one sees at a glance, and not past it. */
const away = (state: GameState): PlayerInput => {
  const { goose, players } = state
  const { place } = players[0]
  if (!isLooseGoose(goose)) return NO_INPUT
  const ways = waysFrom(state.doors, place)
  const its = waysFrom(state.doors, goose.place)
  const worth = (cell: number) =>
    (its.far.get(cell) ?? 99) - ways.far.get(cell)!
  const [best] = ways.cells
    .filter((cell) => ways.far.get(cell)! <= 24)
    .toSorted(
      (one, other) =>
        worth(other) - worth(one) || ways.far.get(other)! - ways.far.get(one)!,
    )
  // Of those that it gets to later than they do, the one furthest from it
  const safe = ways.cells
    .filter(
      (cell) => ways.far.get(cell)! <= 24 && worth(cell) >= worth(best) - 3,
    )
    .toSorted(
      (one, other) => (its.far.get(other) ?? 99) - (its.far.get(one) ?? 99),
    )
  return stepTo(place, ways, safe[0])
}
const isNear = ({ goose, players }: GameState, tiles: number) =>
  isLooseGoose(goose) && distance(goose.place, players[0].place) < tiles * TILE

export const stands: Bot = () => NO_INPUT
export const walks: Bot = (state) => (isNear(state, 7) ? away(state) : NO_INPUT)
/** Out of the way of a goose that is about to charge along it, or on from it. */
const aside = (state: GameState, goose: Goose): PlayerInput => {
  const { place } = state.players[0]
  const ways = waysFrom(state.doors, place)
  const to = goose.to ?? place
  const [x, y] = [to.x - goose.place.x, to.y - goose.place.y]
  const long = Math.max(1, Math.sqrt(x * x + y * y))
  const worth = (cell: number) => {
    const { at } = FLOOR.cells[cell]
    const across = (at.x - goose.place.x) * y - (at.y - goose.place.y) * x
    return Math.abs(across / long) + 0.5 * distance(at, goose.place)
  }
  const [best] = ways.cells
    .filter((cell) => ways.far.get(cell)! <= 8)
    .toSorted((one, other) => worth(other) - worth(one))
  return { ...stepTo(place, ways, best), runs: true }
}
/** They walk too, and run for it as soon as it hisses, as who has been bitten does. */
export const runs: Bot = (state) => {
  if (!isNear(state, 7)) return NO_INPUT
  const { goose } = state
  const isWarned =
    isLooseGoose(goose) && ["hisses", "charges"].includes(goose.does)
  return isWarned ? aside(state, goose as Goose) : away(state)
}
/**
 * Somebody new, who takes a few seconds to understand, then goes out by the front door
 * with it behind them, and shuts that from the street once it is out too, or runs on
 * down the street.
 */
export const luresFrom =
  (begins: number): Bot =>
  (state, seed) => {
    const { goose, players, step, doors } = state
    const [{ place }] = players
    if (!isLooseGoose(goose)) return NO_INPUT
    const thinks = (6 + (seed % 5)) * SECOND
    if (step < begins + thinks) return runs(state, seed)
    const isOut = isInStreet(inn, place)
    if (!isOut) {
      if (!doors[DOOR.id]) {
        const to = goTo(state, INSIDE)
        return distance(place, INSIDE) < TILE
          ? { ...to, interactPressed: step % 10 === 0 }
          : to
      }
      // It has to come along.
      if (!isNear(state, 9)) return NO_INPUT
      return {
        ...goTo(state, OUTSIDE),
        ...(isNear(state, 4.5) && { runs: true }),
      }
    }
    if (
      isInStreet(inn, goose.place) &&
      distance(place, middleOf(DOOR.doorway!)) < 1.6 * TILE
    )
      return { ...NO_INPUT, interactPressed: step % 4 === 0 }
    return { ...goTo(state, inn.wayOut!), runs: true }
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

/** Those of the pile-up that are left: the toilet, and then the water, the nearest first. */
const wetJobs = (state: GameState) =>
  Object.keys(inn.rooms)
    .flatMap((room) => jobsIn(inn, state, room, CONFIG))
    .filter(({ type, id }) => type === "toilet" || id.endsWith("-water"))
    .toSorted((one, other) => {
      const farTo = (job: typeof one) =>
        distance(middleOf(job), state.players[0].place) -
        (job.type === "toilet" ? 1e6 : 0)
      return farTo(one) - farTo(other)
    })

/** Round the mouse to its far side from the way out, and then at it. */
const drives = (state: GameState, mouse: Place): PlayerInput => {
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

/** Somebody quick, who gets the goose out, then sees to the toilet and the water, and then the mouse. */
export const copes: Bot = (state, seed) => {
  const { goose, players, mice, pileUp } = state
  const [{ place }] = players
  if (pileUp === undefined) return NO_INPUT
  if (isLooseGoose(goose) && goose.does !== "leaves")
    return luresFrom(pileUp)(state, seed)
  const [job] = wetJobs(state)
  if (job) {
    // Right over the water, as a door nearer than that is what they would use.
    const isThere =
      (job.type === "toilet"
        ? isInReach(place, job, CONFIG)
        : distance(place, middleOf(job)) < 0.7 * TILE) &&
      jobsIn(inn, state, roomAt(inn, place), CONFIG).some(
        ({ id }) => id === job.id,
      )
    return isThere
      ? {
          ...NO_INPUT,
          interactPressed: players[0].workIn === undefined,
          interactHeld: true,
        }
      : goInto(state, middleOf(job))
  }
  const mouse = Object.values(mice).find(isLoose)
  return mouse ? drives(state, mouse.place) : NO_INPUT
}
