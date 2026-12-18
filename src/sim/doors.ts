import type { Player } from "./state"
import { placeOf, type Door, type World } from "./world"

/** The player on the other side of the door. */
export const goThrough = (
  world: World,
  player: Player,
  door: Door,
): Player => ({
  ...player,
  place: placeOf(world.maps, door.to),
})
