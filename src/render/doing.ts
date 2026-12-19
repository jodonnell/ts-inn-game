import type { Config } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import type { GameState, Player } from "@/src/sim/state"
import type { Point, Rect, World } from "@/src/sim/world"
import type { PoseName } from "./acting"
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
}>

/** The point of something that is nearest, unless one stands on it. */
const edgeOf = ({ x, y, width, height }: Rect, from: Point): Point | null => {
  const point = {
    x: Math.min(Math.max(from.x, x), x + width),
    y: Math.min(Math.max(from.y, y), y + height),
  }
  return point.x === from.x && point.y === from.y ? null : point
}

const doneBy = (
  world: World,
  state: GameState,
  player: Player,
  config: Config,
): Omit<Deed, "holdsKey"> | undefined => {
  const { talk, workIn, place } = player
  if (talk) {
    const guest = state.guests.find(({ id }) => id === talk.guest)
    return { pose: "talk", towards: guest?.place ?? null }
  }
  if (workIn !== 0) return undefined
  const { hold } = interactionsOf(world, state, player, config)
  return hold ? { pose: "work", towards: edgeOf(hold, place) } : undefined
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
  const standing: Deed = { pose: "stand", towards: null, holdsKey }
  if (kind === "guest") {
    const host = state.players.find(({ talk }) => talk?.guest === id)
    return host ? { ...standing, pose: "talk", towards: host.place } : standing
  }
  const player = state.players.find((each) => each.id === id)
  return { ...standing, ...(player && doneBy(world, state, player, config)) }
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
