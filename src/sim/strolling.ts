import type { Config } from "./config"
import { doorTapOf, isInDoorway, isBarred, passageTowards } from "./doors"
import type { Around } from "./guests"
import type { Walked } from "./mud"
import type { GameState, Guest } from "./state"
import { insideFrontDoor, roundThings, turnAtDesk } from "./ways"
import { distance, placeOf, roomAt, type Place, type World } from "./world"

/*
 * How whoever goes by themselves gets anywhere in the inn: guests, and the staff too.
 */

/** Walks a step straight to another place in the same room. */
export const walkTowards = (
  from: Place,
  to: Place,
  { guestSpeed }: Config,
): Walked => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  // Unlike Math.hypot, Math.sqrt gives the same result in every browser.
  const left = Math.sqrt(dx * dx + dy * dy)
  if (left <= guestSpeed) return { end: to, distance: Math.round(left) }
  const end = {
    ...from,
    x: from.x + Math.round((dx / left) * guestSpeed),
    y: from.y + Math.round((dy / left) * guestSpeed),
  }
  return { end, distance: guestSpeed }
}

/** Where a guest is after a step towards a goal, and what they did to doors. */
type Stepped = Walked &
  Readonly<{
    place: Place
    through: Guest["through"]
    doors: GameState["doors"]
  }>

/** Where to walk to first: from the row at the desk to the front door, along it. */
const viaTurn = (world: World, from: Place, to: Place): Place => {
  const inside = insideFrontDoor(world)
  const turn = turnAtDesk(world)
  const isWayOut = to.x === inside?.x && to.y === inside.y
  const isInRow = from.y === turn?.y && from.x !== turn.x
  return isWayOut && isInRow ? turn : to
}

/**
 * A step towards a goal from a room, straight to it or to the door that is the
 * first on the way there, and round what stands in between. Who gets to that
 * door is to go through it next, or is across at once if it has no doorway, as
 * in a made-up inn of rooms apart.
 */
const walkInRoom = (
  world: World,
  from: Place,
  goal: Place,
  config: Config,
): Walked & Readonly<{ place: Place; through: Guest["through"] }> => {
  const [here, there] = [roomAt(world, from), roomAt(world, goal)]
  const walkTo = (to: Place) => {
    const next = roundThings(
      world,
      here,
      from,
      viaTurn(world, from, to),
      config,
    )
    const walked = walkTowards(from, next, config)
    return { ...walked, place: walked.end, through: undefined }
  }
  if (here === there) return walkTo(goal)
  const passage = passageTowards(world, here, there)
  if (!passage) return walkTo(from)
  const { at, beyond } = passage
  const walked = walkTo(at)
  if (walked.end !== at) return walked
  const to = roomAt(world, beyond)
  const door = world.rooms[here].doors.find((each) => each.to.room === to)
  if (!door?.doorway) return { ...walked, place: beyond }
  return { ...walked, through: { from: here, to, shut: false } }
}

/** The place beyond the door that somebody is walking through. */
const beyondOf = (
  { rooms }: World,
  { from, to }: NonNullable<Guest["through"]>,
): Place =>
  placeOf(rooms, rooms[from].doors.find((door) => door.to.room === to)!.to)

/**
 * How far it is to anywhere in the inn by the way that `walkToGoal` leads, or Infinity if
 * none does. So it gets less with every step of that way, but for those that doors take.
 */
export const lengthOfWay = (
  world: World,
  { place, through }: Pick<Guest, "place" | "through">,
  goal: Place,
  config: Config,
): number => {
  let [at, far] = [place, 0]
  const goTo = (next: Place) => {
    far += distance(at, next)
    at = next
  }
  if (through) goTo(beyondOf(world, through))
  const there = roomAt(world, goal)
  for (;;) {
    const here = roomAt(world, at)
    const passage =
      here === there ? undefined : passageTowards(world, here, there)
    if (here !== there && !passage) return Infinity
    const end = passage?.at ?? goal
    while (distance(at, end) > 0) {
      const to = viaTurn(world, at, end)
      const next = roundThings(world, here, at, to, config)
      goTo(distance(at, next) > 0 ? next : end)
    }
    if (!passage) return far
    if (passage.isNextStep) at = passage.beyond
    else goTo(passage.beyond)
  }
}

/**
 * Walks a step of the way to anywhere in the inn. In the way are doors,
 * and what stands in the rooms. Going to another room leads through every room between, in
 * front of one door after another and then through it to in front of it on the
 * other side. A closed door takes them a step to open, and if they opened it, a step
 * to shut behind them, once nobody stands in it. Where no way leads, or a door on it
 * is boarded up or locked, they stay where they are.
 */
export const walkToGoal = (
  world: World,
  around: Pick<
    Around,
    | ("doors" | "players" | "guests" | "maid" | "handyman" | "cleaners")
    | "chef"
    | ("inspector" | "closedRooms" | "kitchen" | "step" | "playFrom")
    | "lockedIn"
  >,
  { place: from, through }: Pick<Guest, "place" | "through">,
  goal: Place,
  config: Config,
): Stepped => {
  const { doors } = around
  const still = { end: from, distance: 0, place: from, through, doors }
  if (!through) return { ...still, ...walkInRoom(world, from, goal, config) }
  const door = world.rooms[through.from].doors.find(
    ({ to }) => to.room === through.to,
  )!
  if (isBarred(world, around, door.id, config))
    return { ...still, through: undefined }
  const beyond = placeOf(world.rooms, door.to)
  if (!doors[door.id]) {
    const opened = { ...doors, [door.id]: true }
    return { ...still, through: { ...through, shut: true }, doors: opened }
  }
  if (from.x !== beyond.x || from.y !== beyond.y) {
    const walked = walkTowards(from, beyond, config)
    return { ...still, ...walked, place: walked.end }
  }
  if (!through.shut)
    return { ...still, ...walkInRoom(world, from, goal, config) }
  // It is closed only once nobody stands in it. For who is away it is left open.
  if (!doorTapOf(world, door, around, config)) {
    const players = around.players.filter(({ away }) => !away)
    // Nor do they wait for a thing that stands in it, such as the washer, which may stay there.
    const people = { ...around, players, walker: undefined, brokenBed: null }
    return isInDoorway(door, people, config)
      ? still
      : { ...still, through: undefined }
  }
  const shut = { ...doors, [door.id]: false }
  return { ...still, through: undefined, doors: shut }
}
