import type { Config } from "./config"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * The rooms that the storm has closed are repaired one after the other, in the order of
 * the world: see shop.ts, where that is paid. A room is open again as the next day begins:
 * see reopening.ts.
 */

/** What a repair is picked by in the shop. It names the room, so that nobody gets another. */
export type RepairId = `repair:${string}`
export const repairIdOf = (room: string): RepairId => `repair:${room}`

/** The repair of a room, and what it costs. */
export type Repair = Readonly<{ id: RepairId; room: string; price: number }>

type Repairs = Pick<GameState, "closedRooms" | "reopensOn">

/** The one that can be paid now: of the next closed room that isn't paid for, if any. */
export const nextRepair = (
  { guestRooms }: Pick<World, "guestRooms">,
  { closedRooms, reopensOn }: Repairs,
  { repair: { prices } }: Config,
): Repair | null => {
  const room = Object.keys(guestRooms).find(
    (each) => closedRooms.includes(each) && !Object.hasOwn(reopensOn, each),
  )
  if (room === undefined) return null
  const before = Object.keys(reopensOn).length
  const price = prices[Math.min(before, prices.length - 1)]
  return { id: repairIdOf(room), room, price }
}
