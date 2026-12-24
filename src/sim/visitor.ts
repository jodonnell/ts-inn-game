import type { Config } from "./config"
import { MASTER_BEDROOM, type LineId } from "./dialogue"
import { endingAt, endingStartOf, type EndingPart } from "./ending"
import { wrongIn } from "./faults"
import { leaderAt, leaderInBed, saidByLeader } from "./morningAfter"
import type { GameState, Guest } from "./state"
import { reassuresSince } from "./visit"
import { insideFrontDoor } from "./ways"
import { roomAt, type InnDoor, type Place, type World } from "./world"

/*
 * Who has reserved the master bedroom, in the ending of the first day: see ending.ts,
 * and as they leave the morning after: see morningAfter.ts.
 * They are no guest, and where they are follows from the step. How a player serves them
 * is in visit.ts.
 */

/** What they are called where people have ids. No player or guest has it. */
export const VISITOR = "visitor"

/** Where they are. */
export type Visitor = Readonly<{
  place: Place
  /** Whether they are on their way through the front door. */
  isAtDoor: boolean
}>

/** The front door, in the room of the desk, if there is one. */
export const frontDoorOf = (world: World): InnDoor | undefined => {
  const { rooms, desk, wayOut } = world
  const street = wayOut && roomAt(world, wayOut)
  return rooms[roomAt(world, desk)].doors.find(({ to }) => to.room === street)
}

const lengthOf = (from: Place, to: Place) =>
  Math.abs(to.x - from.x) + Math.abs(to.y - from.y)

/** They pass those who wait at the desk at so many tiles. */
const PASSES = 0.85

/** The way from the front door to the bell, along the desk and round who waits there. */
const wayIn = (world: World, config: Config): readonly Place[] => {
  const door = frontDoorOf(world)
  const inside = insideFrontDoor(world)
  if (!door || !inside || !world.counter) return []
  const { desk } = world
  const y = desk.y + Math.round(PASSES * config.unitsPerTile)
  return [
    ...[{ x: inside.x, y: door.y }, inside],
    ...[{ x: inside.x, y }, { x: desk.x, y }, desk],
  ]
}

/** So far along a way, as a share of it, and how far that is. */
const along = (way: readonly Place[], share: number) => {
  const legs = way.slice(1).map((to, i) => ({ from: way[i], to }))
  const whole = legs.reduce((sum, { from, to }) => sum + lengthOf(from, to), 0)
  const far = share * whole
  let left = far
  for (const { from, to } of legs) {
    const length = lengthOf(from, to)
    if (left <= length) {
      const part = length === 0 ? 0 : left / length
      const place = {
        x: from.x + (to.x - from.x) * part,
        y: from.y + (to.y - from.y) * part,
      }
      return { place, far }
    }
    left -= length
  }
  return { place: way[way.length - 1], far: whole }
}

/** How much of the way in they have gone in each part they are there for. */
const SHARES: Partial<Record<EndingPart, (share: number) => number>> = {
  comesIn: (share) => share,
  asks: () => 1,
  looks: () => 1,
  getsKids: () => 1,
  goesOut: (share) => 1 - share,
}

type When = Pick<GameState, "step" | "playFrom" | "players" | "visit">

export const visitorAt = (
  world: World,
  state: When,
  config: Config,
): Visitor | null => {
  const now = endingAt(state, 0, config)
  const leaves = leaderAt(world, state, config)
  if (leaves) return { place: leaves, isAtDoor: false }
  const shareOf = now && SHARES[now.part]
  const way = shareOf ? wayIn(world, config) : []
  if (!now || !shareOf || way.length === 0) return null
  const { place, far } = along(way, shareOf(now.share))
  // From the threshold to right inside
  return { place, isAtDoor: far < lengthOf(way[0], way[1]) }
}

/**
 * What they say with nobody talking to them, since the step it began, or null for
 * nothing. They look whether their room is ready by the state as it is.
 */
export const saidByVisitor = (
  world: World,
  state: GameState,
  config: Config,
): Readonly<{ line: LineId; since: number }> | null => {
  const part = endingAt(state, 0, config)?.part
  const since = (from: EndingPart) =>
    state.playFrom! + endingStartOf(from, state, config)
  if (part === "asks") {
    const reassures = reassuresSince(state, config)
    return reassures === null ? null : { line: "noRush", since: reassures }
  }
  const { visit } = state
  const isAlone = visit !== null && "alone" in visit
  if (part === "looks" && isAlone)
    return { line: "helpsHimself", since: since("looks") }
  const isReady = !isAlone && wrongIn(world, state, MASTER_BEDROOM) === null
  if (part === "looks" && !isReady)
    return { line: "wontMind", since: since("looks") }
  if (part === "looks" || part === "getsKids")
    return { line: "getsTheKids", since: since(isReady ? "looks" : "getsKids") }
  return saidByLeader(world, state, config)
}

/** They as a guest, for who draws one. */
const AS_GUEST = {
  ...{ id: VISITOR, look: 0, plan: "stay" },
  ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
  tired: { level: 0, at: 0, rises: 0, falls: 0, isFalling: true },
  restless: { level: 0, at: 0, rises: 0 },
  ...{ cameOn: 0, checksOut: 1, asked: false, moved: false, wrong: null },
  ...{ looked: 0, wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} as const satisfies Omit<Guest, "place" | "room">

/**
 * A state as it is drawn on the morning after: with them among the guests while they are
 * in bed, as they lie there and get up like one. It is the same state at any other time.
 */
export const withVisitorInBed = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const inBed = leaderInBed(world, state, config)
  if (!inBed) return state
  const { room, place, rises } = inBed
  const guest: Guest = {
    ...{ ...AS_GUEST, room, place },
    doing: rises === null ? "sleeping" : { rises, from: "bed", then: "toDoor" },
  }
  return { ...state, guests: [...state.guests, guest] }
}
