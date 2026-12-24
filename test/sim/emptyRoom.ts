import type { RoomMap } from "@/src/sim/world"
import { NO_SCENERY } from "@/src/sim/buildWorld"

/** A room with nothing in it, but for where it is and how large. */
export const EMPTY_ROOM: Omit<RoomMap, "x" | "y" | "width" | "height"> = {
  ...{ walls: [], furniture: [], floors: [], windows: [], lamps: [] },
  ...{ markers: {}, doors: [], fixtures: [], litter: [] },
  scenery: NO_SCENERY,
}
