import type { Config } from "@/src/sim/config"
import { faultsIn } from "@/src/sim/faults"
import { interactionsOf } from "@/src/sim/interaction"
import { carriedBy, kindOf, type Lying } from "@/src/sim/litter"
import type { LineId } from "@/src/sim/dialogue"
import { moodOf } from "@/src/sim/personalities"
import { isOnPhone } from "@/src/sim/phone"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { counterOf, isAtFrontDesk } from "@/src/sim/talking"
import type { Point, Rect, World } from "@/src/sim/world"
import type { PoseName } from "./poses"
import type { Side } from "./stance"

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
  holds: Lying["kind"] | "towel" | null
  /** The middle of what they work on. */
  job: Point | null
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
  if (talk) {
    const guest = state.guests.find((each) => each.id === talk.guest)
    return { ...STANDING, pose: "talk", towards: guest?.place ?? null }
  }
  const job = jobOf(world, state, player, config)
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
  goodbyeHappy: "relief",
  goodbyeUnhappy: "cross",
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
  if (doing === "atDoor" || says?.line === "leakFixed") {
    const pose = doing === "atDoor" ? "dismay" : "relief"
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
  if (player?.towel) return { ...doing, holdsKey, holds: "towel" }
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
