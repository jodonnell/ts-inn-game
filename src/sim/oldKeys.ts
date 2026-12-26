import type { Config } from "./config"
import { isHeldBy } from "./loose"
import { isClosed } from "./openRooms"
import { deal, randomBelow } from "@/src/shared/sim/random"
import { floorOf } from "./scurrying"
import { isBehindCounter } from "./standing"
import type { GameState } from "./state"
import { isStuckIn } from "./walking"
import { findRoom, type World } from "./world"

/*
 * A few old keys that lie about the inn while a guest is locked in, one of which fits:
 * see lockedIn.ts. Each has a mark, and so has the lock.
 */

/** What can be on an old key, and on the lock that it fits. */
export const MARKS = ["moon", "star", "heart", "clover"] as const
export type Mark = (typeof MARKS)[number]

/** The id of the key with a mark, which is what kind of thing it is too. */
export type OldKeyId = `${Mark}Key`
export const keyOfMark = (mark: Mark): OldKeyId => `${mark}Key`
export const OLD_KEYS: readonly OldKeyId[] = MARKS.map(keyOfMark)

export type OldKeys = Pick<GameState, "oldKeys">

/** The one that a player has in hand, if any. */
export const oldKeyOf = (
  { oldKeys }: OldKeys,
  playerId: string,
): OldKeyId | undefined =>
  OLD_KEYS.find(
    (id) => Object.hasOwn(oldKeys, id) && isHeldBy(oldKeys[id], playerId),
  )

type Around = Pick<
  GameState,
  "step" | "playFrom" | "doors" | "closedRooms" | "kitchen"
>

/** The rooms that all players can go in and out of now, but for the street and the cellar. */
const openRoomsOf = (
  world: World,
  state: Around,
  config: Config,
): readonly string[] => {
  const { rooms, guestRooms, wayOut, cellar } = world
  const ofGuests = Object.entries(guestRooms).flatMap(
    ([room, { bathroom }]) => [room, bathroom],
  )
  const street = wayOut && findRoom({ rooms }, wayOut)
  return Object.keys(rooms).filter(
    (room) =>
      room !== street &&
      room !== cellar &&
      !ofGuests.includes(room) &&
      !isClosed(world, state, room, config),
  )
}

/** The keys as they lie about at first: each in another room, for as long as there are any. */
export const scatterKeys = (
  world: World,
  state: Around,
  config: Config,
  drawnBefore: number,
): Readonly<{ oldKeys: GameState["oldKeys"]; random: number }> => {
  const { width, height } = config.lockedIn.keySize
  const { cells } = floorOf(world, config)
  const rooms = openRoomsOf(world, state, config)
  const { dealt, random: afterRooms } = deal(rooms, MARKS.length, drawnBefore)
  let random = afterRooms
  const lying = OLD_KEYS.map((id, i) => {
    const free = cells.filter(
      ({ at, room, door, isByWall }) =>
        room === dealt[i] &&
        door === undefined &&
        !isByWall &&
        !isBehindCounter(world, at) &&
        !isStuckIn(world, state.doors, at, config),
    )
    const drawn = randomBelow(random, free.length)
    random = drawn.random
    const { x, y } = free[drawn.value].at
    const at = { kind: "floor", x: x - width / 2, y: y - height / 2 } as const
    return [id, at] as const
  })
  return { oldKeys: Object.fromEntries(lying), random }
}
