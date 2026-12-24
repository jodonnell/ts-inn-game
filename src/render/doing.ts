import { openedAt } from "@/src/sim/wind"
import { isInSeat, isUpset } from "@/src/sim/beds"
import { surpriseOf } from "@/src/sim/surprise"
import { childrenAt } from "@/src/sim/children"
import { isAghast } from "@/src/sim/uproar"
import type { Config } from "@/src/sim/config"
import { playStepAt } from "@/src/sim/clock"
import { cutStrikes } from "@/src/sim/lightning"
import { nearnessOf } from "@/src/sim/storm"
import { faultsIn } from "@/src/sim/faults"
import { SALLY, taskOf, type Task } from "@/src/sim/housework"
import { interactionsOf } from "@/src/sim/interaction"
import { isInSuite, isOutburst } from "@/src/sim/intruding"
import { carriedBy, kindOf, type Carried } from "@/src/sim/litter"
import type { LineId } from "@/src/sim/dialogue"
import { isLooseGoose } from "@/src/sim/goose"
import { isFleeing } from "@/src/sim/mice"
import { moodOf } from "@/src/sim/personalities"
import type { Job } from "@/src/sim/jobs"
import { isOnPhone } from "@/src/sim/phone"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { isShoutingAtOthers, rivalsOf } from "@/src/sim/quarrel"
import { isStuckIn } from "@/src/sim/walking"
import {
  roomAt,
  type Place,
  type Point,
  type Rect,
  type World,
} from "@/src/sim/world"
import { sweptAt } from "./cobwebs"
import {
  FEEDS_FROM,
  FEEDS_IN,
  HAMMERS_FROM,
  PLUNGES_FROM,
  PLUNGES_IN,
  SWEEPS_FROM,
} from "./jobPoses"
import type { PoseName } from "./poses"
import { SIGH, sighOf } from "@/src/sim/morningAfter"
import { saidByVisitor, VISITOR, visitorAt } from "@/src/sim/visitor"
import { isWaiting } from "@/src/sim/visit"
import type { Side } from "./stance"
import { stoveDoorOf } from "./stove"
import { isSaidBy } from "@/src/sim/speech"
import { counterOf, isAtFrontDesk, isNewAtDesk } from "@/src/sim/standing"

/*
 * What people are seen doing, from nothing but the state of the game: so it is
 * the same on every screen.
 */

export type Who = Readonly<{
  kind: "player" | "guest" | "maid" | "visitor"
  id: string
}>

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
  /** How they are with reduced motion in place of a pose that is too sudden. */
  calm?: PoseName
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
 * for their heads, and take turns, as there is one bowl for both plungers.
 */
const PLUNGING: readonly Spot[] = [
  { round: -0.35 },
  { round: 1.5, ahead: PLUNGES_IN / 2 },
]

/**
 * The same for the door of a stove: to both sides of it, with the hand that the camera
 * sees. Two who are there take turns with the wood and the poker.
 */
const FEEDING: readonly Spot[] = [
  { round: -0.95, hand: "right" },
  { round: 1.37, hand: "left", ahead: FEEDS_IN / 2 },
]

/** How far apart two are who help each other, in tiles, if there is room. */
const ELBOW_ROOM = 0.6

type Stand = Readonly<{ from: Point }> & Omit<Spot, "round">

/** Those spots, so many tiles from the middle of something. */
const standsRound = (
  { x, y }: Point,
  tiles: number,
  spots: readonly Spot[],
  { unitsPerTile }: Config,
): readonly Stand[] =>
  spots.map(({ round, ...how }) => ({
    ...how,
    from: {
      x: x + tiles * unitsPerTile * Math.sin(round),
      y: y + tiles * unitsPerTile * Math.cos(round),
    },
  }))

const apart = (one: Point, other: Point) =>
  Math.hypot(one.x - other.x, one.y - other.y)

/**
 * Where someone is drawn who works on something: up to it, wherever they reached it
 * from. In the order of the state, each has the nearest of these that is left, so few are
 * moved as a friend joins them.
 */
const stepsUpTo = <T extends Stand>(
  stands: readonly T[],
  world: World,
  state: GameState,
  player: Player,
  job: Job,
  config: Config,
): T | undefined => {
  const nearestOf = (left: readonly T[], { place }: Player): T | undefined =>
    left.toSorted(
      (one, other) => apart(one.from, place) - apart(other.from, place),
    )[0]
  let left = stands
  for (const each of state.players) {
    if (each.id === player.id) break
    if (jobOf(world, state, each, config)?.id !== job.id) continue
    const taken = nearestOf(left, each)
    if (!taken) break
    const offOf = ({ from }: T) => apart(from, taken.from)
    const others = left.toSorted((one, other) => offOf(other) - offOf(one))
    const roomy = others.filter(
      (stand) => offOf(stand) > ELBOW_ROOM * config.unitsPerTile,
    )
    // In a tight place they are as far apart as they can be.
    left = roomy.length > 0 ? roomy : others.slice(0, 1)
  }
  return nearestOf(left, player)
}

/** Where to kneel around a spot of a board. */
const KNEELING: readonly Spot[] = Array.from({ length: 12 }, (_, i) => ({
  round: (i * Math.PI) / 6,
  // So that no two strike at once
  ahead: (i % 2) * 0.28,
}))

/** Everywhere there is room to kneel at a board, with the spot of it to hammer on. */
const standsAtBoard = (
  { x, y, width, height }: Rect,
  world: World,
  { doors }: GameState,
  config: Config,
) =>
  [0.5, 0.15, 0.85]
    .map((share): Point => ({ x: x + share * width, y: y + height / 2 }))
    .flatMap((nail) =>
      standsRound(nail, HAMMERS_FROM, KNEELING, config).map((stand) => ({
        ...stand,
        nail,
      })),
    )
    .filter(({ from }) => !isStuckIn(world, doors, from, config))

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
  const { talk, place, bitten } = player
  if (bitten) return { ...STANDING, pose: "yowch" }
  if (talk && world.phone && isOnPhone(player)) {
    return { ...STANDING, pose: "onPhone", towards: middleOf(world.phone) }
  }
  const job = jobOf(world, state, player, config)
  if (talk && !job) {
    const guest =
      talk.guest === VISITOR
        ? visitorAt(world, state, config)
        : state.guests.find((each) => each.id === talk.guest)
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
  if (job.type === "coffee" || job.type === "fuses") {
    return { pose: "refill", towards: edge, job: middle }
  }
  if (job.type === "toilet") {
    const at = stepsUpTo(
      standsRound(middle, PLUNGES_FROM, PLUNGING, config),
      ...([world, state, player, job, config] as const),
    )
    return { pose: "plunge", towards: middle, job: middle, ...at }
  }
  if (job.type === "fire") {
    const door = doorOf(job, config)
    const at = stepsUpTo(
      standsRound(door, FEEDS_FROM, FEEDING, config),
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
  if (job.type === "board") {
    const stand = stepsUpTo(
      standsAtBoard(job, world, state, config),
      ...([world, state, player, job, config] as const),
    )
    const { nail = middle, ...at } = stand ?? {}
    return { pose: "repair", towards: nail, job: nail, ...at }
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
  settledIn: "relief",
  ...{ turnedAwayToday: "slump", assignedToday: "relief" },
  turnedAwayFull: "slump",
  ...{ reassignedToday: "relief", isBetterToday: "relief" },
  settledInToday: "relief",
  goodbyeHappy: "relief",
  goodbyeUnhappy: "cross",
}

/** Where the nearest of some people is, but for players whose window is gone. */
const nearestTo = (
  from: Point,
  people: readonly (Player | Guest)[],
): Point | null => {
  const [nearest] = people
    .filter((each) => !("away" in each && each.away))
    .map(({ place }) => ({
      place,
      far: Math.hypot(place.x - from.x, place.y - from.y),
    }))
    .toSorted((one, other) => one.far - other.far)
  return nearest?.place ?? null
}

/** For how many seconds someone is startled who is walked in on. */
export const STARTLED_SECONDS = 0.65
/** People are startled by strikes at least this near. */
const STARTLES = 0.75

/** How somebody who walked in on a guest has made them angry. */
export type Outrage = Readonly<{
  /** Who of those there is nearest. */
  towards: Point | null
  /** How many seconds ago they last shouted. */
  since: number
  /** That was as somebody came in, which startles them. */
  isStart: boolean
}>

/** How many seconds ago something made people there jump, if anything did. */
const jumpedAt = (
  world: World,
  state: GameState,
  place: Place,
  config: Config,
): number => {
  const opened = openedAt(state)
  const isByDoor = roomAt(world, place) === roomAt(world, world.desk)
  const wind = opened !== null && isByDoor ? state.step - opened : Infinity
  const last =
    state.power === null ? undefined : cutStrikes(state, config).at(-1)
  const isNear = last && nearnessOf(last, config) >= STARTLES
  const strike = isNear ? playStepAt(state) - last.step : Infinity
  return Math.min(wind, strike) / config.stepsPerSecond
}

/**
 * Who only stands about jumps as the wind throws the front door open beside them, and
 * at lightning right outside while the power is out.
 */
const startled = (
  world: World,
  doing: Doing,
  state: GameState,
  place: Place,
  config: Config,
): Doing =>
  doing.pose === "stand" &&
  jumpedAt(world, state, place, config) < STARTLED_SECONDS
    ? { ...doing, pose: "jolt", calm: "stand" }
    : doing

/**
 * A guest who is surprised jumps, and then gapes at it with their hands in the air: at
 * once if they sit. They only breathe again as the lights go on.
 */
const surprised = (
  world: World,
  doing: Doing,
  state: GameState,
  guest: Guest,
  config: Config,
): Doing => {
  const surprise = surpriseOf(world, state, guest, config)
  if (!surprise) return startled(world, doing, state, guest.place, config)
  const { kind, since, at } = surprise
  if (kind === "light") return { ...STANDING, pose: "relief" }
  const gone = (state.step - since) / config.stepsPerSecond
  const isJumping = gone < STARTLED_SECONDS && !isInSeat(guest)
  return {
    ...{ ...STANDING, pose: isJumping ? "jolt" : "aghast", calm: "aghast" },
    towards: at,
    // Not all as one
    ahead: 0.23 * state.guests.findIndex(({ id }) => id === guest.id),
  }
}

/** Players who only stand about once the children have left let out a sigh. */
const sighing = (
  world: World,
  state: GameState,
  doing: Doing,
  config: Config,
): Doing => {
  const sigh = doing.pose === "stand" ? sighOf(world, state, config) : null
  if (!sigh) return doing
  const gone = (state.step - sigh.since) / config.stepsPerSecond
  if (gone >= SIGH.lasts) return doing
  return { ...doing, pose: gone < SIGH.lets ? "breatheIn" : "letGo" }
}

/** What a guest is angry about now, but not one who was woken: see guestBed.ts. */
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

/** From this near, guests who wait look at nothing but the goose, in tiles. */
const FEARS_GOOSE_WITHIN = 7

/** The goose, if it is near somebody, and in the same room. */
const gooseNear = (
  world: World,
  { goose }: GameState,
  place: Place,
  { unitsPerTile }: Config,
): Point | null =>
  isLooseGoose(goose) &&
  roomAt(world, goose.place) === roomAt(world, place) &&
  apart(goose.place, place) < FEARS_GOOSE_WITHIN * unitsPerTile
    ? goose.place
    : null

const doneByGuest = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Doing => {
  const { players } = state
  const { id, plan, room, wet, looked, place, doing, says } = guest
  if (guest.bitten) return { ...STANDING, pose: "yowch" }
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
  const goose = gooseNear(world, state, place, config)
  if (goose && isAtFrontDesk(guest))
    return { ...STANDING, pose: "shiver", towards: goose }
  const rivals = isNewAtDesk(guest) ? rivalsOf(world, state.guests, guest) : []
  if (rivals.length > 0) {
    const isLoud = isShoutingAtOthers(guest, state.step, config)
    return {
      ...{ ...STANDING, pose: isLoud ? "scold" : "cross" },
      towards: nearestTo(place, rivals),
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
  if (doing === "panics" || doing === "trembles" || isFleeing(doing)) {
    const pose = doing === "trembles" ? "shiver" : "panic"
    return { ...STANDING, pose, towards: nearestTo(place, players) }
  }
  if (doing === "calmsDown") return { ...STANDING, pose: "relief" }
  return STANDING
}

const POSE_FOR: Readonly<Record<Task["kind"], PoseName>> = {
  ...{ makeBed: "makeBed", mop: "scrub", pickUp: "stoop", seeTo: "refill" },
}

const doneByMaid = (world: World, state: GameState, config: Config): Doing => {
  const { here } = state.maid
  if (typeof here?.smokes === "number") return { ...STANDING, pose: "smoke" }
  const task = here?.busy && taskOf(world, state, here.room, config)
  if (!task) return STANDING
  const pose = POSE_FOR[task.kind]
  return {
    ...{ pose, job: middleOf(task.at) },
    towards: edgeOf(task.at, here.place),
  }
}

/** Someone who stares at the nearest of the children, but not all as one. */
const appalledBy = (
  world: World,
  state: GameState,
  { id, place }: Player | Guest,
  config: Config,
): Doing => {
  const [nearest] = childrenAt(world, state, 0, config).toSorted(
    (one, other) => apart(one.place, place) - apart(other.place, place),
  )
  const all = [...state.guests, ...state.players].map((each) => each.id)
  return {
    ...{ ...STANDING, pose: "aghast", towards: nearest?.place ?? null },
    ahead: 0.23 * all.indexOf(id),
  }
}

/** What someone has in hand besides a key, if anything. */
const heldBy = (world: World, state: GameState, id: string) => {
  const held = carriedBy(state, id)
  return held === undefined ? null : kindOf(world, state, held)
}

const holdsKeyOf = ({ keys }: GameState, kind: Who["kind"], id: string) =>
  Object.values(keys).some(
    (holder) => holder !== "rack" && holder.kind === kind && holder.id === id,
  )

export const deedOf = (
  world: World,
  state: GameState,
  { kind, id }: Who,
  config: Config,
): Deed => {
  if (kind === "visitor") {
    const { place } = visitorAt(world, state, config) ?? {}
    // Over the desk, to whoever is behind it
    const towards = place && { x: place.x, y: place.y - config.unitsPerTile }
    const host = state.players.find(({ talk }) => talk?.guest === id)
    const says = saidByVisitor(world, state, config)
    const isTalking =
      host !== undefined ||
      (says !== null && !isSaidBy(says, state.step, config))
    const isAtDesk = isTalking || isWaiting(state, config)
    return {
      ...{ ...STANDING, pose: isTalking ? "talk" : "stand" },
      towards: host?.place ?? (isAtDesk ? (towards ?? null) : null),
      ...{ holdsKey: holdsKeyOf(state, "guest", id), holds: null },
    }
  }
  const isInUproar = isAghast(world, state, { kind, id }, config)
  const holdsKey = holdsKeyOf(state, kind, id)
  if (kind === "maid") {
    const holds = heldBy(world, state, SALLY)
    return { ...doneByMaid(world, state, config), holdsKey, holds }
  }
  if (kind === "guest") {
    const guest = state.guests.find((each) => each.id === id)
    if (guest && isInUproar)
      return {
        ...appalledBy(world, state, guest, config),
        holdsKey,
        holds: null,
      }
    const doing = guest
      ? surprised(
          world,
          doneByGuest(world, state, guest, config),
          state,
          guest,
          config,
        )
      : STANDING
    return { ...doing, holdsKey, holds: null }
  }
  const player = state.players.find((each) => each.id === id)
  if (player && isInUproar) {
    const holds = heldBy(world, state, id)
    return { ...appalledBy(world, state, player, config), holdsKey, holds }
  }
  const doing = player
    ? startled(
        world,
        sighing(
          world,
          state,
          doneByPlayer(world, state, player, config),
          config,
        ),
        state,
        player.place,
        config,
      )
    : STANDING
  return { ...doing, holdsKey, holds: heldBy(world, state, id) }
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
