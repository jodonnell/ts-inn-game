import { isUpset } from "@/src/sim/beds"
import type { Config } from "@/src/sim/config"
import { faultsIn } from "@/src/sim/faults"
import { interactionsOf } from "@/src/sim/interaction"
import { isInSuite, isOutburst } from "@/src/sim/intruding"
import { carriedBy, kindOf, type Carried } from "@/src/sim/litter"
import type { LineId } from "@/src/sim/dialogue"
import { moodOf } from "@/src/sim/personalities"
import type { Job } from "@/src/sim/jobs"
import { isOnPhone } from "@/src/sim/phone"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { counterOf, isAtFrontDesk, isSaidBy } from "@/src/sim/talking"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt, type Point, type Rect, type World } from "@/src/sim/world"
import { sweptAt } from "./cobwebs"
import {
  FEEDS_FROM,
  FEEDS_IN,
  PLUNGES_FROM,
  SWEEPS_FROM,
  type PoseName,
} from "./poses"
import type { Side } from "./stance"
import { stoveDoorOf } from "./stove"

/*
 * What people are seen doing, from nothing but the state of the game: so it is
 * the same on every screen.
 */

export type Who = Readonly<{ kind: "player" | "guest"; id: string }>

export type Deed = Readonly<{
  pose: PoseName
  /** What they face while they do it, if it makes any difference. */
  towards: Point | null
  holdsKey: boolean
  /** What they carry besides a key, if anything. */
  holds: Carried | null
  /** The middle of what they work on, and how many tiles up it is if not on the floor. */
  job: (Point & Readonly<{ up?: number }>) | null
  /** Where they are drawn while they do it, if not where they are. */
  from?: Point
  /** The hand that does it, if only one does. */
  hand?: Side
  /** How many seconds ahead of others they are with it, if at all. */
  ahead?: number
}>

/** The point of something that is nearest, unless one stands on it. */
const edgeOf = ({ x, y, width, height }: Rect, from: Point): Point | null => {
  const point = {
    x: Math.min(Math.max(from.x, x), x + width),
    y: Math.min(Math.max(from.y, y), y + height),
  }
  return point.x === from.x && point.y === from.y ? null : point
}
const middleOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

/** The door of a stove, on the floor. */
const doorOf = (stove: Rect, { unitsPerTile }: Config): Point => {
  const { x, y, width, height } = stove
  const [west, north, wide, deep] = [x, y, width, height].map(
    (each) => each / unitsPerTile,
  )
  const door = stoveDoorOf({ x: west, z: north, width: wide, depth: deep })
  return { x: door.x * unitsPerTile, y: door.z * unitsPerTile }
}

type Doing = Omit<Deed, "holdsKey" | "holds">
const STANDING: Doing = { pose: "stand", towards: null, job: null }

/** The job someone holds interact for. */
const jobOf = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
) =>
  player.workIn === 0 ? interactionsOf(world, state, player, config).hold : null

/** Somewhere to do a job from, on the way round it from the south to the east. */
type Spot = Readonly<{
  round: number
  /** The hand that does it, if only one does. */
  hand?: Side
  /** How many seconds they are ahead of others at it. */
  ahead?: number
}>

/**
 * Where there is room to plunge a toilet: a bit to the west of its front, so that
 * the camera sees past them, and beside it. Two who help each other have room there
 * for their heads.
 */
const PLUNGING: readonly Spot[] = [{ round: -0.35 }, { round: 1.5 }]

/**
 * The same for the door of a stove: to both sides of it, with the hand that the camera
 * sees. Two who are there take turns with the wood and the poker.
 */
const FEEDING: readonly Spot[] = [
  { round: -0.95, hand: "right" },
  { round: 1.37, hand: "left", ahead: FEEDS_IN / 2 },
]

/**
 * Where someone is drawn who works on something so many tiles from its middle: up to
 * it, wherever they reached it from. In the order of the state, each has the nearest
 * spot that is left, so few are moved as a friend joins them.
 */
const stepsUpTo = (
  { x, y }: Point,
  tiles: number,
  spots: readonly Spot[],
  world: World,
  state: GameState,
  player: Player,
  job: Job,
  config: Config,
): Pick<Doing, "from" | "hand" | "ahead"> => {
  const far = tiles * config.unitsPerTile
  const all = spots.map(({ round, ...how }) => ({
    ...how,
    from: { x: x + far * Math.sin(round), y: y + far * Math.cos(round) },
  }))
  const nearestOf = (places: typeof all, { place }: Player) =>
    places.toSorted(
      ({ from: one }, { from: other }) =>
        Math.hypot(one.x - place.x, one.y - place.y) -
        Math.hypot(other.x - place.x, other.y - place.y),
    )[0]
  let left = all
  for (const each of state.players) {
    if (each.id === player.id) break
    if (jobOf(world, state, each, config)?.id !== job.id) continue
    const taken = nearestOf(left, each)
    left = left.filter((spot) => spot !== taken)
  }
  return nearestOf(left.length > 0 ? left : all, player)
}

/** So far apart are the places tried on the way to a web, in tiles. */
const NEARER = 0.1

/**
 * Where someone is drawn who sweeps a web: straight on towards it from where they are,
 * until they are near enough or something is in the way.
 */
const stepsNearTo = (
  { x, y }: Point,
  tiles: number,
  world: World,
  { doors }: GameState,
  { place }: Player,
  config: Config,
): Point => {
  const [east, south] = [x - place.x, y - place.y]
  const far = Math.hypot(east, south) / config.unitsPerTile
  const count = Math.max(0, Math.floor((far - tiles) / NEARER))
  let from: Point = place
  for (let i = 1; i <= count; i += 1) {
    const share = (i * NEARER) / far
    const next = { x: place.x + share * east, y: place.y + share * south }
    if (isStuckIn(world, doors, next, config)) break
    from = next
  }
  return from
}

const doneByPlayer = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Doing => {
  const { talk, place } = player
  if (talk && world.phone && isOnPhone(player)) {
    return { ...STANDING, pose: "onPhone", towards: middleOf(world.phone) }
  }
  const job = jobOf(world, state, player, config)
  if (talk && !job) {
    const guest = state.guests.find((each) => each.id === talk.guest)
    return { ...STANDING, pose: "talk", towards: guest?.place ?? null }
  }
  if (!job) {
    const isPuffing = player.puffs !== undefined
    return isPuffing ? { ...STANDING, pose: "puff" } : STANDING
  }
  const edge = edgeOf(job, place)
  const middle = middleOf(job)
  if (job.type === "bed") {
    return { pose: "makeBed", towards: edge, job: middle }
  }
  if (job.type === "coffee") {
    return { pose: "refill", towards: edge, job: middle }
  }
  if (job.type === "toilet") {
    const at = stepsUpTo(
      ...([middle, PLUNGES_FROM, PLUNGING] as const),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "plunge", towards: middle, job: middle, ...at }
  }
  if (job.type === "fire") {
    const door = doorOf(job, config)
    const at = stepsUpTo(
      ...([door, FEEDS_FROM, FEEDING] as const),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "feedFire", towards: door, job: door, ...at }
  }
  if (job.type === "web") {
    const { webs = [] } = world.rooms[roomAt(world, place)]
    const web = webs.find(({ id }) => id === job.id)
    if (web) {
      const at = sweptAt(web, config)
      const from = stepsNearTo(
        ...([at, SWEEPS_FROM, world, state, player, config] as const),
      )
      return { pose: "sweep", towards: at, job: at, from }
    }
  }
  return { pose: "scrub", towards: edge && middle, job: middle }
}

/** How guests take what is said, if it is more than talk. */
const TAKEN: Partial<Record<LineId, PoseName>> = {
  turnedAway: "slump",
  assigned: "relief",
  reassigned: "relief",
  complaint: "cross",
  needsRoomImpatient: "cross",
  needsRoomAngry: "cross",
  willWaitUntilReady: "cross",
  isBetter: "relief",
  tellsOfLeak: "dismay",
  settledIn: "relief",
  ...{ turnedAwayToday: "slump", assignedToday: "relief" },
  turnedAwayFull: "slump",
  ...{ reassignedToday: "relief", isBetterToday: "relief" },
  settledInToday: "relief",
  goodbyeHappy: "relief",
  goodbyeUnhappy: "cross",
}

/** How someone looks who waits for their leak to be fixed, as they say this. */
const WAITING: Partial<Record<LineId, PoseName>> = {
  ...{ pleaseHurry: "talk", notTooLong: "talk" },
  ...{ saidRightAway: "scold", saidShortly: "scold" },
  ...{ leakFixed: "relief", leakFixedAtOnce: "relief" },
  leakFixedInTime: "relief",
}

/** Where the nearest player is who is there. */
const nearestTo = (from: Point, players: readonly Player[]): Point | null => {
  const [nearest] = players
    .filter(({ away }) => !away)
    .map(({ place }) => ({
      place,
      far: Math.hypot(place.x - from.x, place.y - from.y),
    }))
    .toSorted((one, other) => one.far - other.far)
  return nearest?.place ?? null
}

/** For how many seconds someone is startled who is walked in on. */
export const STARTLED_SECONDS = 0.65

/** How somebody who walked in on a guest has made them angry. */
export type Outrage = Readonly<{
  /** Who of those there is nearest. */
  towards: Point | null
  /** How many seconds ago they last shouted. */
  since: number
  /** That was as somebody came in, which startles them. */
  isStart: boolean
}>

/** What a guest is angry about now, but not one who was woken: see inBed.ts. */
export const outrageOf = (
  world: World,
  { step, players }: Pick<GameState, "step" | "players">,
  { doing, room, place, says }: Guest,
  { stepsPerSecond }: Config,
): Outrage | null => {
  if (!isUpset(doing) || !doing.then || room === null) return null
  const there = players.filter((player) => isInSuite(world, room, player.place))
  return {
    towards: nearestTo(place, there),
    since: says ? (step - says.since) / stepsPerSecond : Infinity,
    isStart: says !== undefined && isOutburst(says.line),
  }
}

const doneByGuest = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Doing => {
  const { players } = state
  const { id, plan, room, wet, looked, place, doing, says } = guest
  // Who calls on the phone goes on with what they do.
  const host = players.find(
    (player) => player.talk?.guest === id && !isOnPhone(player),
  )
  if (host?.talk) {
    const pose = TAKEN[host.talk.line] ?? "talk"
    return { ...STANDING, pose, towards: host.place }
  }
  const outrage = outrageOf(world, state, guest, config)
  if (outrage) {
    const { since, isStart, towards } = outrage
    const isShouting = says && !isSaidBy(says, state.step, config)
    const scolds = isShouting ? "scold" : "cross"
    const pose = isStart && since < STARTLED_SECONDS ? "jolt" : scolds
    return { ...STANDING, pose, towards }
  }
  if (plan === "atMachine") {
    const machine = world.rooms[roomAt(world, place)].fixtures.find(
      (fixture) => fixture.id === world.coffee?.machine,
    )
    const pose = guest.cup === undefined ? "cross" : "fillCup"
    return {
      ...STANDING,
      pose,
      towards: machine ? edgeOf(machine, place) : null,
    }
  }
  if (isAtFrontDesk(guest)) {
    const isCross = plan === "complain" || moodOf(guest, config) !== "calm"
    const pose = isCross ? "cross" : wet ? "shiver" : "stand"
    const counter = counterOf(world, guest)
    const towards = counter && edgeOf(counter.behind, place)
    return { ...STANDING, pose, towards }
  }
  if (plan === "inspect" && looked > 0 && room !== null) {
    const [fault] = faultsIn(world, state, room)
    return {
      ...{ ...STANDING, pose: "dismay" },
      towards: fault ? middleOf(fault) : null,
    }
  }
  const waits = says && WAITING[says.line]
  if (doing === "atDoor" || waits) {
    const pose = waits ?? "dismay"
    return { ...STANDING, pose, towards: nearestTo(place, players) }
  }
  const leak = room === null ? undefined : world.guestRooms[room].leak
  if (doing === "standsBy" && leak) {
    return { ...STANDING, pose: "cross", towards: middleOf(leak.puddle) }
  }
  return STANDING
}

export const deedOf = (
  world: World,
  state: GameState,
  { kind, id }: Who,
  config: Config,
): Deed => {
  const holdsKey = Object.values(state.keys).some(
    (holder) => holder !== "rack" && holder.kind === kind && holder.id === id,
  )
  if (kind === "guest") {
    const guest = state.guests.find((each) => each.id === id)
    const doing = guest ? doneByGuest(world, state, guest, config) : STANDING
    return { ...doing, holdsKey, holds: null }
  }
  const player = state.players.find((each) => each.id === id)
  const doing = player ? doneByPlayer(world, state, player, config) : STANDING
  const held = carriedBy(state, id)
  const holds = held === undefined ? null : kindOf(world, state, held)
  return { ...doing, holdsKey, holds }
}

/** How much it counts which hand is further from the wall behind, if at all. */
const OFF_THE_WALL = 0.2

/**
 * The hand to hold a key in for someone who faces this way: the one nearer to
 * the camera, which looks from the south-east, or their body could hide it. If
 * neither is, it is the one to the south-west, as all that stands by a wall is
 * at the back of rooms.
 */
export const carryingSide = (heading: number): Side => {
  const left = { x: Math.cos(heading), z: -Math.sin(heading) }
  return left.x + left.z + OFF_THE_WALL * (left.z - left.x) > 0
    ? "left"
    : "right"
}
