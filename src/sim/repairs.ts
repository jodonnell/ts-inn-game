import type { Config } from "./config"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * Closed rooms are repaired one after the other, in the order of the world: see shop.ts,
 * where that is paid. In an inn with a town around it nobody is paid for that: see
 * projects.ts. A room is open again as the next day begins: see reopening.ts.
 */

/** What a repair is picked by in the shop. It names the room, so that nobody gets another. */
export type RepairId = `repair:${string}`
export const repairIdOf = (room: string): RepairId => `repair:${room}`

/** The repair of a room, and what it costs. */
export type Repair = Readonly<{ id: RepairId; room: string; price: number }>

/** The one that can be paid now: of the next closed room that isn't paid for, if any. */
export const nextRepair = (
  { guestRooms }: Pick<World, "guestRooms">,
  {
    closedRooms,
    reopensOn,
    projects,
  }: Pick<GameState, "closedRooms" | "reopensOn" | "projects">,
  { repair: { price } }: Config,
): Repair | null => {
  if (projects) return null
  const room = Object.keys(guestRooms).find(
    (each) => closedRooms.includes(each) && !Object.hasOwn(reopensOn, each),
  )
  return room === undefined ? null : { id: repairIdOf(room), room, price }
}
