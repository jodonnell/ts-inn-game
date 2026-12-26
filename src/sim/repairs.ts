import type { Config } from "./config"
import type { Stock } from "./junk"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * Closed rooms are repaired one after the other, in the order of the world: see shop.ts,
 * where that is paid. Those that the storm has closed cost wood and metal from the cellar
 * besides (see junk.ts), and those boarded up in a wing money alone. A room is open again as the next day begins:
 * see reopening.ts.
 */

/** What a repair is picked by in the shop. It names the room, so that nobody gets another. */
export type RepairId = `repair:${string}`
export const repairIdOf = (room: string): RepairId => `repair:${room}`

/** The repair of a room, and what it costs: money, and wood and metal, of which there may be none. */
export type Repair = Readonly<{
  id: RepairId
  room: string
  price: number
  needs: Stock
}>

const NOTHING: Stock = { wood: 0, metal: 0 }

type Repairs = Pick<GameState, "closedRooms" | "reopensOn">

/** The one that can be paid now: of the next closed room that isn't paid for, if any. */
export const nextRepair = (
  { guestRooms }: Pick<World, "guestRooms">,
  { closedRooms, reopensOn }: Repairs,
  { repair: { prices, boardedUp }, cellar: { repairs } }: Config,
): Repair | null => {
  const room = Object.keys(guestRooms).find(
    (each) => closedRooms.includes(each) && !Object.hasOwn(reopensOn, each),
  )
  if (room === undefined) return null
  const id = repairIdOf(room)
  const isStorms = (each: string) => guestRooms[each].closesOn !== undefined
  if (!isStorms(room)) return { id, room, price: boardedUp, needs: NOTHING }
  const before = Object.keys(reopensOn).filter(isStorms).length
  const ofIts = <T>(all: readonly T[]) => all[Math.min(before, all.length - 1)]
  return { id, room, price: ofIts(prices), needs: ofIts(repairs) }
}
