import { innPlan } from "@/src/sim/rooms"
import type { InnPlan } from "@/src/sim/world"
import { buildWorld } from "@/src/sim/buildWorld"

/*
 * The inn as it is, people asleep in it, but no mouse to come: for tests of what
 * guests do otherwise.
 */

export const calmPlan: InnPlan = {
  ...innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(innPlan.guestRooms).map(([name, { mouse: _, ...room }]) => {
      void _
      return [name, room]
    }),
  ),
}
export const calmInn = buildWorld(calmPlan)
