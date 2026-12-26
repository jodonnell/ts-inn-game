import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { Place } from "@/src/sim/world"

const { markers, descent } = world.rooms[world.cellar!]
const { steps } = descent!

/** At the foot of the stairs down to the cellar, clear of the last step. */
export const footOfStairs: Place = {
  x: steps.x + steps.width + (3 * CONFIG.unitsPerTile) / 4,
  y: markers.entrance.y,
}
