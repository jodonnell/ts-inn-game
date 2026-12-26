import { trayOf } from "@/src/sim/cooking"
import { isUpForMouse } from "@/src/sim/mice"
import { isToMakeUp } from "@/src/sim/makingUp"
import { coursesOf } from "@/src/sim/recipes"
import { isKept } from "@/src/sim/reserved"
import { roomWithRing } from "@/src/sim/ring"
import { isShoeWantedIn } from "@/src/sim/shoe"
import { isOrderOn } from "@/src/sim/serving"
import type { Ordered } from "./dishDrawings"
import type { GameState, Want } from "@/src/sim/state"
import { isStayingOn } from "@/src/sim/stays"
import type { World } from "@/src/sim/world"

/** The cards that can hang on the door of a guest room, but for those with a dish. */
export const DOOR_CARDS = [
  "do not disturb",
  "in the shower",
  "wants a towel",
  "toilet is blocked",
  "wants a coffee",
  "waits for luggage",
  "bin is full",
  "cobweb over the bed",
  "wants clean sheets",
  "reserved",
  "shoe is wanted",
  "make up room",
] as const
export type DoorCard = (typeof DOOR_CARDS)[number]
/** And the one with whatever is ordered there. */
export type DishCard = `wants ${string}`
export const dishCardOf = ({ what, fillings }: Ordered): DishCard => {
  const all = `wants ${coursesOf(what).join(" and ")}` as const
  return fillings ? `${all} of ${fillings.join(" and ")}` : all
}

/** The one for each thing that a guest can want. */
const WANTED = {
  ...{ towel: "wants a towel", toilet: "toilet is blocked" },
  ...{ coffee: "wants a coffee", bin: "bin is full" },
  ...{ cobweb: "cobweb over the bed", sheets: "wants clean sheets" },
} as const satisfies Record<Want, DoorCard>

/** What was ordered to a room, if it is on the tray that a player has in hand. */
export const dishFor = (state: GameState, room: string, playerId: string) => {
  const tray = trayOf(state, playerId)?.[1]
  if (!tray) return undefined
  return state.guests.find(
    (guest) =>
      guest.room === room &&
      guest.breakfast &&
      isOrderOn(guest.breakfast, tray),
  )?.breakfast
}

/**
 * The one card on the door of a guest room, if any: a breakfast that whoever looks has in
 * hand for them goes first, for them alone, and then what its guest wants, and then that one is in the shower, then their luggage, and then a shoe in there that somebody who left wants back. Once all who stay there have gone out, or nobody has it, it asks to make up
 * the room, until it is fully clean. One that is kept for somebody on a later day says so
 * instead.
 */
export const doorCardOf = (
  world: World,
  state: GameState,
  room: string,
  /** Who looks at it. */
  playerId?: string,
): DoorCard | DishCard | null => {
  const dish =
    playerId === undefined ? undefined : dishFor(state, room, playerId)
  if (dish) return dishCardOf(dish)
  const guests = state.guests.filter((guest) => guest.room === room)
  const [wish] = guests.flatMap(({ wants }) => wants ?? [])
  if (wish) return WANTED[wish.what]
  if (guests.some(({ plan }) => plan === "showers")) return "in the shower"
  // It shows a plunger, which is what they need for a ring in a drain too.
  if (roomWithRing(state) === room) return WANTED.toilet
  const isForLuggage = guests.some(
    ({ awaitsLuggage, asksDown, luggageDown }) =>
      awaitsLuggage !== undefined || (asksDown !== undefined && !luggageDown),
  )
  if (isForLuggage) return "waits for luggage"
  if (isShoeWantedIn(world, state, room)) return "shoe is wanted"
  const staying = guests.filter(isStayingOn)
  const inside = staying.filter(({ plan }) => plan === "stay")
  if (inside.length > 0)
    return inside.every(({ doing }) => isUpForMouse(doing))
      ? null
      : "do not disturb"
  if (isKept(state, room)) return "reserved"
  return isToMakeUp(world, state, room) ? "make up room" : null
}
