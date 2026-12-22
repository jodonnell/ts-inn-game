import { innPlan } from "@/src/sim/rooms"
import { buildWorld, type InnPlan } from "@/src/sim/world"

/*
 * The inn as it is, people asleep in it, but no ceiling leaks: for tests of what
 * guests do otherwise.
 */

export const dryInnPlan: InnPlan = {
  ...innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(innPlan.guestRooms).map(([name, { leak: _, ...room }]) => {
      void _
      return [name, room]
    }),
  ),
}
export const dryInn = buildWorld(dryInnPlan)
