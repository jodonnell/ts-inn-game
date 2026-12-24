import { innPlanWith } from "@/src/sim/rooms"
import type { RoomSize } from "@/src/sim/roomSizes"
import type { World } from "@/src/sim/world"
import { buildWorld } from "@/src/sim/buildWorld"

const innWith = (sizeOf: (room: string) => RoomSize) =>
  buildWorld(innPlanWith(sizeOf))

const MASTER = "room-1"

/** All of them large, as each can become */
export const largeInn = innWith(() => "large")
/** All of them small but for the master bedroom, which is always large */
export const smallInn = innWith((room) => (room === MASTER ? "large" : "small"))

/** The inn with its rooms in other sizes, for tests that must pass in each */
export const SIZED_INNS: readonly (readonly [string, World])[] = [
  ["every standard room small", smallInn],
  ["every room large", largeInn],
  // One behind the hallway and one in front of it, among small ones
  ...["room-3", "room-4"].map(
    (large) =>
      [
        `only ${large} large`,
        innWith((room) =>
          room === MASTER || room === large ? "large" : "small",
        ),
      ] as const,
  ),
]
