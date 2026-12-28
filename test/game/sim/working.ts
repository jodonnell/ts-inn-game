import { BARTER } from "@/src/game/sim/barter"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { puttingDown } from "@/src/sim/atWork"
import { SALLY } from "@/src/sim/housework"
import { dayOf, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { atTime, begun, beside, withAt, withTown } from "./days"

/* A guest who makes up rooms for their bed. */

const HOUR = 60
const morningAfter = atTime(begun(), (24 + 9) * HOUR)
const todayOf = (state: WholeState) => dayOf(timeOf(state, CONFIG), CONFIG)

const { patient } = morningAfter.town!
export const worker = morningAfter.guests.find(
  ({ id, room: own }) => own !== null && id !== patient?.id,
)!
export const own = worker.room!
const isHurt = ({ id }: Guest) => id === patient?.id
/** Out until the evening */
export const outFor = (each: Guest, state: WholeState): Guest => {
  const { shift: _, outing: __, seat: ___, doing: ____, ...guest } = each
  void [_, __, ___, ____]
  const until = Math.floor(timeOf(state, CONFIG)) + 9 * HOUR
  const place = innWorld.wayOut!
  return { ...guest, plan: "out", place, busyUntil: until }
}
const handOfSally = {
  who: { id: SALLY, slowness: 1, tapSteps: 1 },
  speed: 1,
  put: (state: GameState) => state,
}
/** The day after they came, with them up in their room, and nobody else there but who is hurt. */
export const dayOfWork = (more: Partial<Guest> = {}): WholeState => {
  const next = atTime(
    withTown(withAt(morningAfter, beside("larder")), {
      nights: 1,
      teller: undefined,
    }),
    24 * HOUR + BARTER.works.from,
  )
  const today = todayOf(next)
  const { shift: _, outing: __, busyUntil: ___, ...upstairs } = worker
  const { seat: ____, ...guest } = upstairs
  const { here: sally, ...maid } = next.maid
  void [_, __, ___, ____]
  const { guestDestination: place } = innWorld.guestRooms[own]
  const stays = { offers: "work", plan: "stay", doing: undefined } as const
  const days = { checksOut: today + 1, decided: today }
  // Sally has come and gone for that day, with nothing in her hands.
  const cleared: WholeState = sally
    ? {
        ...next,
        ...puttingDown(
          ...([innWorld, next, handOfSally, sally, CONFIG] as const),
        ),
      }
    : next
  return {
    ...cleared,
    maid: { ...maid, day: today },
    arrivals: { ...next.arrivals, day: today, due: [] },
    guests: next.guests.map((each) => {
      if (each.id === worker.id)
        return { ...guest, ...stays, ...days, place, ...more }
      return isHurt(each) ? each : outFor(each, next)
    }),
  }
}
