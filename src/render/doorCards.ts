import { isUpForLeak } from "@/src/sim/leaks"
import { isToMakeUp } from "@/src/sim/makingUp"
import type { GameState } from "@/src/sim/state"
import { isStayingOn } from "@/src/sim/stays"
import type { World } from "@/src/sim/world"

/** The cards that can hang on the door of a guest room. */
export const DOOR_CARDS = [
  "do not disturb",
  "wants a towel",
  "make up room",
] as const
export type DoorCard = (typeof DOOR_CARDS)[number]

/**
 * The one card on the door of a guest room, if any: what its guest wants goes
 * first. Once all who stay there have gone out, or nobody has it, it asks to make up
 * the room, until it is fully clean.
 */
export const doorCardOf = (
  world: World,
  state: GameState,
  room: string,
): DoorCard | null => {
  const guests = state.guests.filter((guest) => guest.room === room)
  if (guests.some(({ wants }) => wants)) return "wants a towel"
  const staying = guests.filter(isStayingOn)
  const inside = staying.filter(({ plan }) => plan === "stay")
  if (inside.length > 0)
    return inside.every(({ doing }) => isUpForLeak(doing))
      ? null
      : "do not disturb"
  return isToMakeUp(world, state, room) ? "make up room" : null
}
