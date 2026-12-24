import { MASTER_BEDROOM } from "@/src/sim/dialogue"
import { buildWorld } from "@/src/sim/world"
import { quietPlan } from "./quietInn"

/** The quiet inn, with the master bedroom reserved on the first day as in the real one. */
export const bookedInn = buildWorld({
  ...quietPlan,
  guestRooms: {
    ...quietPlan.guestRooms,
    [MASTER_BEDROOM]: {
      ...quietPlan.guestRooms[MASTER_BEDROOM],
      reservedOn: 0,
    },
  },
})
