import { offOf } from "./beds"
import { MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import { flightsBetween } from "./doors"
import {
  findRoom,
  middleOf,
  placeOf,
  roomAt,
  type InnDoor,
  type Place,
  type Rect,
  type RoomMap,
  type World,
  distance,
} from "./world"

/** Right inside the front door, or null if none leads from the desk's room to the street. */
export const insideFrontDoor = (world: World): Place | null => {
  const { rooms, desk, wayOut } = world
  const street = wayOut && findRoom(world, wayOut)
  if (street === undefined) return null
  const lobby = roomAt(world, desk)
  const back = rooms[street].doors.find(({ to }) => to.room === lobby)
  return back ? placeOf(rooms, back.to) : null
}

/**
 * Where the way between the desk and the front door turns, as the carpet does:
 * along the desk, and then up to the door.
 */
export const turnAtDesk = (world: World): Place | null => {
  const inside = insideFrontDoor(world)
  return inside && { x: inside.x, y: world.desk.y }
}

/** Whether a straight way leads through an area, and not only along its edge. */
export const leadsThrough = (from: Place, to: Place, area: Rect) => {
  let [enters, leaves] = [0, 1]
  for (const [start, end, least, size] of [
    [from.x, to.x, area.x, area.width],
    [from.y, to.y, area.y, area.height],
  ]) {
    const [near, far] = [least - start, least + size - start]
    const way = end - start
    if (way === 0) {
      if (near >= 0 || far <= 0) return false
      continue
    }
    enters = Math.max(enters, Math.min(near / way, far / way))
    leaves = Math.min(leaves, Math.max(near / way, far / way))
  }
  return enters < leaves
}

/** Whether a place is in an area, and not only on its edge. */
export const isInside = ({ x, y }: Place, area: Rect) =>
  x > area.x &&
  x < area.x + area.width &&
  y > area.y &&
  y < area.y + area.height

/** An area with so much around it. */
export const widerBy = (off: number, { x, y, width, height }: Rect): Rect => ({
  ...{ x: x - off, y: y - off },
  ...{ width: width + 2 * off, height: height + 2 * off },
})

const cornersOf = ({ x, y, width, height }: Rect): Place[] => [
  { x, y },
  { x: x + width, y },
  { x, y: y + height },
  { x: x + width, y: y + height },
]

/** How far it is along walls, as rooms and the hallway lie, by the stairs between floors. */
const alongWalls = (world: World, from: Place, to: Place): number => {
  let [far, start] = [0, from]
  const goTo = (next: Place) => {
    far += Math.abs(next.x - start.x) + Math.abs(next.y - start.y)
  }
  for (const { steps, leads, apart } of flightsBetween(world, from, to)) {
    const [foot, head] = [steps.x + steps.width, steps.x]
    const [near, end] = leads === "up" ? [foot, head] : [head, foot]
    const { y } = middleOf(steps)
    goTo({ x: near, y })
    far += steps.width
    start = { x: end + apart.x, y: y + apart.y }
  }
  goTo(to)
  return far
}

/**
 * About how many minutes somebody takes from where they lie or sit to another place: they
 * get up, and then walk there.
 */
export const minutesToWalk = (
  world: World,
  from: Place,
  to: Place,
  { riseSteps, guestSpeed, stepsPerDay }: Config,
  /** How far they walk in a step, if it isn't as far as others. */
  pace = guestSpeed,
): number => {
  const far = alongWalls(world, from, to)
  const steps = riseSteps + far / pace
  return Math.ceil((steps * MINUTES_PER_DAY) / stepsPerDay)
}

/** By room, as walls never move. */
const jutting = new WeakMap<RoomMap, readonly Rect[]>()

/** The walls of a room with a corner that one can walk round, as where it is in an L. */
const juttingWalls = (room: RoomMap, off: number): readonly Rect[] => {
  const before = jutting.get(room)
  if (before) return before
  const { walls, floors } = room
  const around = walls.map((wall) => widerBy(off, wall))
  const isFree = (corner: Place) =>
    floors.some((floor) => isInside(corner, floor)) &&
    !around.some((area) => isInside(corner, area))
  const found = walls.filter((_, i) => cornersOf(around[i]).some(isFree))
  jutting.set(room, found)
  return found
}

/** A corner on a way: the first one of it, and how long it is up to here. */
type Reached = Readonly<{ at: Place; first: Place; far: number }>

/**
 * Where to walk to next on the way to another place in a room: there, or to the
 * first corner of the shortest way round what stands in between. It is straight
 * there if no way leads round.
 */
export const roundThings = (
  world: World,
  room: string,
  from: Place,
  to: Place,
  config: Config,
): Place => {
  const { walls, furniture, fixtures } = world.rooms[room]
  const off = offOf(config)
  const jut = juttingWalls(world.rooms[room], off)
  const things = [...furniture, ...fixtures, ...jut]
  /** What nobody walks through. Who is closer to a thing than one can stand goes by the thing itself. */
  const areas = things.map((thing) => {
    const area = widerBy(off, thing)
    return isInside(from, area) || isInside(to, area) ? thing : area
  })
  const isClear = (start: Place, end: Place) =>
    !areas.some((area) => leadsThrough(start, end, area))
  if (isClear(from, to)) return to

  const solid = [...walls, ...things].map((thing) => widerBy(off, thing))
  let corners = things
    .flatMap((thing) => cornersOf(widerBy(off, thing)))
    .filter((corner) => !solid.some((area) => isInside(corner, area)))
  let reached: Reached[] = corners
    .filter((corner) => isClear(from, corner))
    .map((at) => ({ at, first: at, far: distance(from, at) }))
  const whole = ({ at, far }: Reached) => far + distance(at, to)
  // The most promising corner first, so the first that sees the end is on the shortest way.
  while (reached.length > 0) {
    const best = reached.reduce((one, other) =>
      whole(other) < whole(one) ? other : one,
    )
    const { at, first, far } = best
    if (isClear(at, to)) return first
    corners = corners.filter((corner) => corner !== at)
    reached = reached.filter((each) => each.at !== at)
    for (const corner of corners) {
      const further = far + distance(at, corner)
      const known = reached.find((each) => each.at === corner)
      if (known && known.far <= further) continue
      if (!isClear(at, corner)) continue
      reached = reached.filter((each) => each !== known)
      reached.push({ at: corner, first, far: further })
    }
  }
  return to
}

/** The front door, in the room of the desk, if there is one. */
export const frontDoorOf = (world: World): InnDoor | undefined => {
  const { rooms, desk, wayOut } = world
  const street = wayOut && roomAt(world, wayOut)
  return rooms[roomAt(world, desk)].doors.find(({ to }) => to.room === street)
}
