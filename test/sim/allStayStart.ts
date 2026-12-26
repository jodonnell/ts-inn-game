import { vi } from "vitest"
import { buildWorld } from "@/src/sim/buildWorld"

/*
 * Stands in for `src/sim/rooms`, in tests of games that go on past the time at
 * which guests check out on the first day: all of them stay a night longer. No
 * mouse has anybody run through doors.
 */

const actual =
  await vi.importActual<typeof import("@/src/sim/rooms")>("@/src/sim/rooms")
export const { innWith } = actual
export const innPlan: typeof actual.innPlan = {
  ...actual.innPlan,
  guestRooms: Object.fromEntries(
    Object.entries(actual.innPlan.guestRooms).map(
      ([name, { mouse: _, ...room }]) => {
        void _
        const sleepers = room.sleepers?.map((sleeper) => ({
          ...sleeper,
          checksOut: Math.max(sleeper.checksOut, 1),
        }))
        return [name, { ...room, sleepers }]
      },
    ),
  ),
}
export const innWorld = buildWorld(innPlan)

/** With wings it is the real one, as no test of these buys any. */
export const { innWith } = actual
