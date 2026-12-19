import { vi } from "vitest"
import type { World } from "@/src/sim/world"

/*
 * Stands in for `src/sim/rooms`, in tests of games that start in the hallway:
 * players are side by side at the door of room 1 there, and not in bed.
 */

const { innWorld: inn } =
  await vi.importActual<typeof import("@/src/sim/rooms")>("@/src/sim/rooms")
const door = inn.guestRooms["room-1"].hallwayEntrance

export const innWorld: World = {
  ...inn,
  playerStarts: [door, { ...door, x: door.x + 3200 }],
}
