import type { Config } from "./config"
import { stockOf, type Stock } from "./junk"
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

/** Whether the storm gets into a room some day, or has. */
const isStorms = (guestRooms: World["guestRooms"], room: string) =>
  guestRooms[room].closesOn !== undefined

type Repairs = Pick<GameState, "closedRooms" | "reopensOn">

/** How many repairs of those are paid. */
const paidFor = (
  guestRooms: World["guestRooms"],
  reopensOn: Repairs["reopensOn"],
) => Object.keys(reopensOn).filter((room) => isStorms(guestRooms, room)).length

/** All wood and metal that the repairs take that aren't paid yet, also before the storm. */
const stillNeeded = (
  { guestRooms }: Pick<World, "guestRooms">,
  { reopensOn }: Pick<Repairs, "reopensOn">,
  { cellar: { repairs } }: Config,
): Stock => {
  const rooms = Object.keys(guestRooms).filter((room) =>
    isStorms(guestRooms, room),
  )
  return repairs.slice(paidFor(guestRooms, reopensOn), rooms.length).reduce(
    (sum, { wood, metal }) => ({
      wood: sum.wood + wood,
      metal: sum.metal + metal,
    }),
    NOTHING,
  )
}

/** Whether a repair still takes wood or metal. */
export const isStockNeeded = (
  ...of: Parameters<typeof stillNeeded>
): boolean => {
  const { wood, metal } = stillNeeded(...of)
  return wood + metal > 0
}

/** What the shop takes of the wood and metal, which is all that no repair needs, and for how much. */
export type Sale = Readonly<{ sells: Stock; pays: number }>

export const saleOf = (
  world: World,
  state: Pick<GameState, "junk" | "junkSpent" | "reopensOn">,
  config: Config,
): Sale => {
  const { woodFor1, metalPays } = config.cellar.sells
  const stock = stockOf(world, state, config)
  const needs = stillNeeded(world, state, config)
  const forWood = Math.floor(Math.max(0, stock.wood - needs.wood) / woodFor1)
  const metal = Math.max(0, stock.metal - needs.metal)
  return {
    sells: { wood: forWood * woodFor1, metal },
    pays: forWood + metal * metalPays,
  }
}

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
  if (!isStorms(guestRooms, room))
    return { id, room, price: boardedUp, needs: NOTHING }
  const before = paidFor(guestRooms, reopensOn)
  const ofIts = <T>(all: readonly T[]) => all[Math.min(before, all.length - 1)]
  return { id, room, price: ofIts(prices), needs: ofIts(repairs) }
}
