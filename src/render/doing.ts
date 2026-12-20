import type { Config } from "@/src/sim/config"
import { faultsIn } from "@/src/sim/guests"
import { interactionsOf } from "@/src/sim/interaction"
import type { LineId } from "@/src/sim/dialogue"
import type { GameState, Guest, Player } from "@/src/sim/state"
import { counterOf } from "@/src/sim/talking"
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
  /** What they work on: its middle, and how much of it is done, from 0 to 1. */
  job: Readonly<{ at: Point; share: number }> | null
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

type Doing = Omit<Deed, "holdsKey">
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
  const { id, talk, place } = player
  if (talk) {
    const guest = state.guests.find((each) => each.id === talk.guest)
    return { ...STANDING, pose: "talk", towards: guest?.place ?? null }
  }
  const job = jobOf(world, state, player, config)
  if (!job) return STANDING
  const edge = edgeOf(job, place)
  const at = middleOf(job)
  const share = job.work / job.workSteps
  if (job.type === "bed") {
    return { pose: "makeBed", towards: edge, job: { at, share } }
  }
  /** There is one bucket, and the first of them has it. */
  const hasBucket = () =>
    state.players.find(
      (each) => jobOf(world, state, each, config)?.id === job.id,
    )?.id === id
  const towards = edge && at
  if (job.type === "leak") {
    if (hasBucket()) return { pose: "placeBucket", towards, job: { at, share } }
    // The puddle on their side of it
    const [side, part] = [edge ?? at, 0.75]
    const beside = {
      x: at.x + (side.x - at.x) * part,
      y: at.y + (side.y - at.y) * part,
    }
    return { pose: "scrub", towards, job: { at: beside, share } }
  }
  return { pose: "scrub", towards, job: { at, share } }
}

/** How guests take what is said, if it is more than talk. */
const TAKEN: Partial<Record<LineId, PoseName>> = {
  turnedAway: "slump",
  assigned: "relief",
  reassigned: "relief",
  complaint: "cross",
}

const doneByGuest = (world: World, state: GameState, guest: Guest): Doing => {
  const { players } = state
  const { id, plan, room, wet, looked, place } = guest
  const host = players.find(({ talk }) => talk?.guest === id)
  if (host?.talk) {
    const pose = TAKEN[host.talk.line] ?? "talk"
    return { ...STANDING, pose, towards: host.place }
  }
  if (plan === "wait" || plan === "complain") {
    const pose = plan === "complain" ? "cross" : wet ? "shiver" : "stand"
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
    const doing = guest ? doneByGuest(world, state, guest) : STANDING
    return { ...doing, holdsKey }
  }
  const player = state.players.find((each) => each.id === id)
  const doing = player ? doneByPlayer(world, state, player, config) : STANDING
  return { ...doing, holdsKey }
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
