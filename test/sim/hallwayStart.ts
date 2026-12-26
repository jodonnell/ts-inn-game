import { vi } from "vitest"
import { CONFIG } from "@/src/sim/config"
import type { World } from "@/src/sim/world"
import { quietOf } from "../quietPlan"
import { buildWorld } from "@/src/sim/buildWorld"

/*
 * Stands in for `src/sim/rooms`, in tests of games that start in the hallway:
 * players are side by side at the door of room 3 there, and not in bed. It is a quiet night: see ../quietPlan.
 */

const actual =
  await vi.importActual<typeof import("@/src/sim/rooms")>("@/src/sim/rooms")
export const { innWith } = actual
export const innPlan = quietOf(actual.innPlan)
const inn = buildWorld(innPlan)
const door = inn.guestRooms["room-3"].hallwayEntrance

export const innWorld: World = {
  ...inn,
  playerStarts: [door, { ...door, x: door.x + CONFIG.unitsPerTile }],
}

/** With wings it is the real one, as no test of these buys any. */
export const { innWith } = actual
