import type { Config } from "../config"
import { toiletOf } from "../jobs"
import type { Eruption, Geyser } from "../state"
import type { World } from "../world"
import {
  type Is,
  areOf,
  isStep,
  keyOf,
  maybe,
  recordOf,
  where,
  whole,
} from "@/src/shared/sim/is"

/** The toilets that erupt, which are of guest rooms that have one: see geyser.ts. */
export const geyserIn = (
  world: World,
  { geyser: { plungeSteps, soothSteps } }: Config,
): Is<Geyser> => {
  const rooms = Object.keys(world.guestRooms).filter((room) =>
    toiletOf(world, room),
  )
  const isEruption = recordOf<Eruption>({
    since: isStep,
    work: whole(0, plungeSteps - 1),
  })
  return where(
    recordOf<Geyser>({
      since: isStep,
      spreadsFrom: isStep,
      toilets: areOf(
        new Set(rooms),
        (data): data is Eruption | "clear" =>
          data === "clear" || isEruption(data),
      ),
      next: maybe(
        recordOf<NonNullable<Geyser["next"]>>({
          room: keyOf(Object.fromEntries(rooms.map((room) => [room, 0]))),
          at: isStep,
          work: whole(0, soothSteps - 1),
        }),
      ),
    }),
    // The one that goes next hasn't yet, and without any that does it would be over.
    ({ toilets, next }) =>
      Object.values(toilets).some((each) => each !== "clear") &&
      !(next && Object.hasOwn(toilets, next.room)),
  )
}
