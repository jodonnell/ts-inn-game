import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import type { WholeState } from "@/src/game/sim/state"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { canBeOnPhone } from "@/src/sim/phone"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, minuteOf, until, withTown } from "./days"

/** Whoever is in their room and could ring. */
const ableIn = ({ guests, town }: WholeState) =>
  guests.find((each) => canBeOnPhone(each) && each.id !== town!.patient!.id)
const first = [1, 2, 3, 4, 5]
  .map((seed) => begun(["ann"], seed))
  .find((state) => ableIn(state) !== undefined)!

/** Somebody in their room is about to ring for a towel. */
const calling = (state: WholeState): WholeState => {
  const by = ableIn(state)!.id
  const at = Math.floor(timeOf(state, CONFIG))
  return {
    ...state,
    guests: state.guests.map((guest) =>
      guest.id === by ? { ...guest, doing: "reading" } : guest,
    ),
    phone: { ...state.phone, calls: [{ by, at, what: "towel" }] },
  }
}

describe("what guests want brought to their room", () => {
  const evening = atTime(first, 16 * 60)

  it("is nothing, as nobody has time for that", () => {
    let state = calling(evening)
    while (minuteOf(state) < 23 * 60) {
      state = after(state, 20)
      expect(state.phone.calls).toEqual([])
      expect(state.guests.filter(({ wants }) => wants)).toEqual([])
      expect(state.guests.filter(({ breakfast }) => breakfast)).toEqual([])
    }
  })

  it("comes back with a switch, and they phone for it", () => {
    const state = withTown(calling(evening), { luxuries: true })
    const ringing = until(state, ({ phone }) => phone.rings !== undefined)
    expect(stateOf(ringing, innWorld)).not.toBeNull()
    expect(ringing.phone.calls).not.toEqual([])
  })
})
