import type { BedId, Config } from "./config"
import { isLivedIn } from "./openRooms"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * Better beds, which the shop sells for one guest room after another, in the order of the
 * world: see shop.ts. Whoever is given a room with one pays more for each night, and minds
 * more: see stays.ts. That goes by the guest, not by the room, so for who slept there
 * before it came nothing changes.
 */

/** What the better bed of a room is picked by in the shop, and what the inn has then. */
export const bedIdOf = (room: string): BedId => `bed:${room}`

/** Whether something in the shop is one, and of which room. */
export const isBedId = (id: string): id is BedId => id.startsWith("bed:")
export const roomOfBed = (id: BedId): string => id.slice("bed:".length)

type Owned = Pick<GameState, "innOwns">

export const hasBetterBed = ({ innOwns }: Owned, room: string): boolean =>
  innOwns.includes(bedIdOf(room))

/** The next one that can be bought: for a room that guests can have, if any is without. */
export const nextBed = (
  { guestRooms }: Pick<World, "guestRooms">,
  state: Pick<GameState, "innOwns" | "closedRooms" | "livedIn">,
): BedId | null => {
  const room = Object.keys(guestRooms).find(
    (each) =>
      !state.closedRooms.includes(each) &&
      !isLivedIn(state, each) &&
      !hasBetterBed(state, each),
  )
  return room === undefined ? null : bedIdOf(room)
}

/** What a night in a room costs whoever is given it now. */
export const priceOfNight = (
  state: Owned,
  room: string,
  { roomPrices, betterBed }: Config,
): number =>
  roomPrices[room] + (hasBetterBed(state, room) ? betterBed.perNight : 0)
