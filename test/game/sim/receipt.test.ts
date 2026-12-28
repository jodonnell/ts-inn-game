import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { RECEIPT } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { WholeState } from "@/src/game/sim/state"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { after, hearingOut, until, withAt } from "./days"

/* Somebody who stayed here once wants their money back, or tells everybody why. */

const visitOf = (state: WholeState) => state.town?.events?.visit
const stepsOf = (minutes: number) =>
  Math.ceil((minutes * CONFIG.stepsPerDay) / MINUTES_PER_DAY)
const asks = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "receipt" }),
  (state) => visitOf(state)?.does === "asks",
)
const [{ place }] = visitOf(asks)!.ones
/** With all of those who have a room up in there, but for so many who are down here. */
const withDown = (state: WholeState, many: number): WholeState => ({
  ...state,
  guests: state.guests
    .filter(({ room }) => room !== null)
    .map((guest, i) => {
      const { doing: _, abed: __, through: ___, seat: ____, ...rest } = guest
      void [_, __, ___, ____]
      return {
        ...{ ...rest, plan: "stay" as const },
        place:
          i < many ? place : innWorld.guestRooms[guest.room!].guestDestination,
      }
    }),
})
const minds = ({ guests }: WholeState) =>
  guests.filter(({ unsettled }) => unsettled).length
const rich = (state: WholeState, has: number): WholeState => ({
  ...state,
  earned: {
    ...{ day: 0, onDay: 0, ...state.earned },
    inAll: (state.earned?.inAll ?? 0) + has - moneyOf(state),
  },
})
/** Right before they tell somebody again. */
const before = {
  ...asks,
  step: visitOf(asks)!.since + stepsOf(RECEIPT.tells) - 2,
}

describe("who wants their money back", () => {
  it("goes with it, and nobody hears a word", () => {
    const has = rich(withAt(withDown(asks, 1), place), 100)
    const paid = hearingOut(has)
    expect(moneyOf(paid)).toBe(100 - RECEIPT.wants)
    expect(visitOf(paid)?.does).toBe("goes")
    const gone = until(paid, (state) => !visitOf(state))
    expect(minds(gone)).toBe(0)
  })

  it("is a right state as they get it", () => {
    const paid = hearingOut(rich(withAt(asks, place), 100))
    expect(visitOf(paid)?.does).toBe("goes")
    expect(stateOf(paid, innWorld)).not.toBeNull()
  })

  it("waits if there isn't as much", () => {
    const heard = hearingOut(rich(withAt(asks, place), RECEIPT.wants - 1))
    expect(visitOf(heard)?.does).toBe("asks")
    expect(moneyOf(heard)).toBe(RECEIPT.wants - 1)
  })

  it("tells one guest after another of it, but only in the lobby", () => {
    expect(minds(after(withDown(before, 0), 4))).toBe(0)
    const told = after(withDown(before, 2), 4)
    expect(minds(told)).toBe(1)
    const next = { ...told, step: told.step + stepsOf(RECEIPT.tells) - 4 }
    expect(minds(after(withDown(next, 2), 4))).toBe(2)
  })

  it("tells nobody while somebody hears them out", () => {
    const talks = hearingOut(withAt(withDown(before, 2), place), 1)
    expect(talks.town!.events!.talks).toBeDefined()
    expect(minds(after(talks, 4))).toBe(0)
  })

  it("goes by themselves in the end", () => {
    const steps = stepsOf(RECEIPT.waits)
    const tired = after({ ...asks, step: asks.step + steps }, 1)
    expect(visitOf(tired)?.does).toBe("goes")
    expect(moneyOf(tired)).toBe(moneyOf(asks))
  })
})
