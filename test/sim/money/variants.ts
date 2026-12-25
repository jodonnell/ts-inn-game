import { CONFIG } from "@/src/sim/config"
import { extrasIn } from "@/src/sim/extras"
import { innWorld as inn } from "@/src/sim/rooms"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import type { Gift } from "./game"
import type { Buy, Buys } from "./player"

/*
 * What is counted: games that go on from the same Saturday evening, each with something
 * else given to the inn for nothing, or bought by its player. All that the shop sells
 * comes from CONFIG, so what is new there is counted without a change here.
 */

export type Variant = Readonly<{
  id: string
  /** What is given on Saturday evening, for nothing. */
  gift: Gift
  /** What the player buys from then on, one after the other, as soon as there is money. */
  buys: Buys
}>

/** Something for sale besides rooms, as a gift, with its price: once, or for each day. */
export const THINGS: readonly Readonly<{
  id: Exclude<Buy, "repair">
  gift: Gift
  price: number
  perDay: number
}>[] = [
  ...itemsIn(CONFIG).map((id) => ({
    ...{ id, gift: { own: [id] }, perDay: 0 },
    price: CONFIG.shop[id].price,
  })),
  ...innItemsIn(CONFIG).map((id) => ({
    ...{ id, gift: { inn: [id] }, perDay: 0 },
    price: CONFIG.innShop[id].price,
  })),
  ...extrasIn(CONFIG).map((id) => ({
    ...{ id, gift: { extras: [id] }, price: 0 },
    perDay: CONFIG.maid.extras[id].perDay,
  })),
]

/** All of them at once. */
const EVERYTHING: Gift = {
  own: itemsIn(CONFIG),
  inn: innItemsIn(CONFIG),
  extras: extrasIn(CONFIG),
}

/** How many rooms the storm closes, and how many are left. */
const CLOSED = Object.values(inn.guestRooms).filter(
  ({ closesOn }) => closesOn !== undefined,
).length
const LEFT = Object.keys(inn.guestRooms).length - CLOSED
/** With how many rooms: as many as are left, one repaired, and all. */
export const ROOMS = Array.from({ length: CLOSED + 1 }, (_, i) => LEFT + i)
export const FEWEST = ROOMS[0]
export const MOST = ROOMS.at(-1)!

/** What docs/outer-loop-plan.md reckons that there is on Saturday evening. */
export const PLANNED_MONEY = 250

const withRooms = (rooms: number, what?: string, gift: Gift = {}): Variant => ({
  id: `${rooms} rooms${what === undefined ? "" : `, ${what}`}`,
  gift: { ...gift, rooms: rooms - LEFT },
  buys: [],
})

/** What is bought, one after the other, in games that differ by nothing else. */
export const SHOPPING: readonly Buys[] = [
  Array.from({ length: CLOSED }, () => "repair" as const),
  ["bigCoffeeMachine", "repair", "repair"],
  ["fullDays", "repair", "repair"],
  ["runningShoes", "repair", "repair"],
]
export const shoppingId = (buys: Buys, money?: number) =>
  `${money === undefined ? "" : `${money} on Saturday, `}buys ${buys.join(", ")}`

export const VARIANTS: readonly Variant[] = [
  ...ROOMS.map((rooms) => withRooms(rooms)),
  // Worth less the less there is to do, or more: so at both ends
  ...[FEWEST, MOST].flatMap((rooms) => [
    ...THINGS.map(({ id, gift }) => withRooms(rooms, id, gift)),
    withRooms(rooms, "everything", EVERYTHING),
    withRooms(rooms, "mended", { mended: true }),
  ]),
  withRooms(MOST, "fullDays and coffeeBreaks", { extras: extrasIn(CONFIG) }),
  ...SHOPPING.flatMap((buys) => [
    { id: shoppingId(buys), gift: {}, buys },
    {
      id: shoppingId(buys, PLANNED_MONEY),
      gift: { money: PLANNED_MONEY },
      buys,
    },
  ]),
]
