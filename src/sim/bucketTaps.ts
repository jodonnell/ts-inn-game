import type { WhenBought } from "./kitchen"
import { bucketUnder, standingAt } from "./buckets"
import type { Config } from "./config"
import { drippingIn, type LeakSpot } from "./leaks"
import { heldOf, isHeldBy } from "./loose"
import { nearestInReach } from "./reach"
import type { GameState, Player } from "./state"
import { isInStreet, roomAt, type World } from "./world"

/*
 * What a tap with a bucket in hand does while the roof leaks: it goes right under a leak
 * nearby, in place of a full one there, or is emptied anywhere out in the street. Else it
 * is picked up and put down like all that is carried: see litter.ts.
 */

/** What a tap does near a leak, by the id of its spot, */
export type SetTap = Readonly<{ kind: "setBucket"; id: string; leak: string }>
/** and out in the street. */
export type EmptyTap = Readonly<{ kind: "emptyBucket"; id: string }>
export type BucketTap = SetTap | EmptyTap

type Leaky = Pick<GameState, "leaks" | "closedRooms" | "buckets"> & WhenBought

const hasRoom = (
  { buckets }: Pick<GameState, "buckets">,
  id: string,
  { leaks }: Config,
) => buckets[id].water < leaks.holds

/** The leaks without a bucket under them that catches anything. */
const uncaught = (
  world: World,
  state: Leaky,
  config: Config,
): readonly LeakSpot[] =>
  drippingIn(world, state, config).filter((spot) => {
    const under = bucketUnder(state, spot, config)
    return under === undefined || !hasRoom(state, under, config)
  })

/** What a tap would do with the bucket that a player has in hand, if they have one. */
export const bucketTapOf = (
  world: World,
  state: Leaky,
  { id: playerId, place }: Pick<Player, "id" | "place">,
  config: Config,
): BucketTap | null => {
  const [id, held] = heldOf(state.buckets, playerId) ?? []
  if (id === undefined || !held) return null
  if (isInStreet(world, place))
    return held.water > 0 ? { kind: "emptyBucket", id } : null
  if (!hasRoom(state, id, config)) return null
  const room = roomAt(world, place)
  const here = uncaught(world, state, config)
    .filter((spot) => spot.room === room)
    .map((spot) => ({ ...spot, width: 0, height: 0 }))
  const spot = nearestInReach(place, here, config)
  return spot ? { kind: "setBucket", id, leak: spot.id } : null
}

/**
 * The buckets after such a tap. It changes nothing if someone settled before them has put
 * another one there.
 */
export const tapBucket = (
  world: World,
  state: Leaky,
  tap: BucketTap,
  playerId: string,
  config: Config,
): GameState["buckets"] => {
  const { buckets } = state
  const held = buckets[tap.id]
  if (!isHeldBy(held, playerId)) return buckets
  if (tap.kind === "emptyBucket")
    return { ...buckets, [tap.id]: { ...held, water: 0 } }
  const spot = uncaught(world, state, config).find(({ id }) => id === tap.leak)
  if (!spot) return buckets
  const full = bucketUnder(state, spot, config)
  return {
    ...buckets,
    ...(full !== undefined && {
      [full]: { kind: "carried", by: playerId, water: buckets[full].water },
    }),
    [tap.id]: standingAt(spot, held.water, config),
  }
}

/** The rooms that a bucket in somebody's hands is wanted in, by how full it is. */
export const roomsForBucket = (
  world: World,
  state: Leaky,
  id: string,
  config: Config,
): readonly string[] => {
  if (hasRoom(state, id, config))
    return uncaught(world, state, config).map(({ room }) => room)
  return world.wayOut ? [roomAt(world, world.wayOut)] : []
}
