import type { Config } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import type { Job } from "@/src/sim/jobs"
import type { GameState, Player } from "@/src/sim/state"
import { isStuckIn } from "@/src/sim/walking"
import type { Point, Rect, World } from "@/src/sim/world"
import { FEEDS_IN, HAMMERS_FROM, PLUNGES_IN } from "./jobPoses"
import { distance } from "./smoothing"
import type { Side } from "@/src/shared/render/stance"

/*
 * Where people are drawn who work on something, so that they reach it, and two who help
 * each other aren't in the same place.
 */

/** The job someone holds interact for. */
export const jobOf = (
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
export const PLUNGING: readonly Spot[] = [
  { round: -0.35 },
  { round: 1.5, ahead: PLUNGES_IN / 2 },
]

/** The same for a basin, on its west side, as a rail stands in front of it. */
export const AT_BASIN: readonly Spot[] = [
  { round: -1.5 },
  { round: -0.6, ahead: PLUNGES_IN / 2 },
]

/**
 * The same for the door of a stove: to both sides of it, with the hand that the camera
 * sees. Two who are there take turns with the wood and the poker.
 */
export const FEEDING: readonly Spot[] = [
  { round: -0.95, hand: "right" },
  { round: 1.37, hand: "left", ahead: FEEDS_IN / 2 },
]

/** How far apart two are who help each other, in tiles, if there is room. */
const ELBOW_ROOM = 0.6

type Stand = Readonly<{ from: Point }> & Omit<Spot, "round">

/** Those spots, so many tiles from the middle of something. */
export const standsRound = (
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

/**
 * Where someone is drawn who works on something: up to it, wherever they reached it
 * from. In the order of the state, each has the nearest of these that is left, so few are
 * moved as a friend joins them.
 */
export const stepsUpTo = <T extends Stand>(
  stands: readonly T[],
  world: World,
  state: GameState,
  player: Player,
  job: Job,
  config: Config,
): T | undefined => {
  const nearestOf = (left: readonly T[], { place }: Player): T | undefined =>
    left.toSorted(
      (one, other) => distance(one.from, place) - distance(other.from, place),
    )[0]
  let left = stands
  for (const each of state.players) {
    if (each.id === player.id) break
    if (jobOf(world, state, each, config)?.id !== job.id) continue
    const taken = nearestOf(left, each)
    if (!taken) break
    const offOf = ({ from }: T) => distance(from, taken.from)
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
export const standsAtBoard = (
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
export const stepsNearTo = (
  { x, y }: Point,
  tiles: number,
  world: World,
  { doors }: GameState,
  { place }: Pick<Player, "place">,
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
