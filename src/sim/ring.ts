import type { Config } from "./config"
import { isNear } from "./reach"
import type { GameState, Ring } from "./state"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * A guest's wedding ring that went down the drain of their basin, on some later days: see
 * laterEvents.ts. Holding interact at the basin plunges it, and after a while the ring hops
 * up for a moment. A press catches it then: that of another, or of who plunges, if they
 * let go in time. Otherwise it slips back, though not as far. After some hours it is gone
 * for good. `GameState.ring` is all there is of it, and stepRing.ts what happens to it.
 */

type Around = Pick<GameState, "ring" | "guests">

/** The id of the job that the basin is. */
export const RING_JOB = "ring"

/** The basin of a guest room, if it has one. */
export const basinOf = (
  { rooms, guestRooms }: World,
  room: string,
): Rect | undefined => {
  const bathroom = guestRooms[room]?.bathroom
  return bathroom === undefined
    ? undefined
    : rooms[bathroom].furniture.find(({ kind }) => kind === "basin")
}

/** The ring that is down a drain now, or null if none is. */
export const ringIn = ({ ring }: Pick<GameState, "ring">): Ring | null =>
  ring === "toLose" ? null : ring

/** The guest room whose basin has a ring in it now, or null if none has. */
export const roomWithRing = ({ ring, guests }: Around): string | null =>
  guests.find(({ id }) => id === ringIn({ ring })?.by)?.room ?? null

/** That basin, and the bathroom it is in. */
export const basinWithRing = (
  world: World,
  state: Around,
): Readonly<{ basin: Rect; bathroom: string }> | null => {
  const room = roomWithRing(state)
  if (room === null) return null
  const basin = basinOf(world, room)
  const { bathroom } = world.guestRooms[room]
  return basin && bathroom !== undefined ? { basin, bathroom } : null
}

/** Whether somebody here can work on that basin: from further away than on anything else. */
export const isAtBasin = (
  from: Place,
  basin: Rect,
  { ring: { reachTiles }, unitsPerTile }: Config,
): boolean => isNear(from, basin, reachTiles * unitsPerTile)

/** What a tap does by the basin while the ring is up. */
export type CatchTap = Readonly<{ kind: "catchRing" }>

/** The ring, if it could be caught from here now. */
export const catchTapOf = (
  world: World,
  state: Around,
  from: Place,
  config: Config,
): CatchTap | null => {
  if (ringIn(state)?.up === undefined) return null
  const at = basinWithRing(world, state)
  if (!at || roomAt(world, from) !== at.bathroom) return null
  return isAtBasin(from, at.basin, config) ? { kind: "catchRing" } : null
}
