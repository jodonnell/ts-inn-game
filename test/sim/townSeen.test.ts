import { describe, expect, it } from "vitest"
import { isInSeat, isRising } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { asSeen } from "@/src/sim/uproar"
import {
  emptyEvening,
  last,
  playUntil,
  townIn,
  waitingFromTown,
} from "./townNight"

/* People from the town are drawn and heard as guests are: see townSeen.ts in src/sim. */

const seenIn = (state: GameState) => asSeen(world, state, CONFIG).guests
const sits = waitingFromTown()

describe("somebody from the town, as they are seen", () => {
  it("is among the guests, with their look, where they are", () => {
    const comes = last(
      playUntil(emptyEvening(), (state) => townIn(state).length > 0),
    )
    const [{ id, look, place }] = townIn(comes)
    expect(seenIn(comes)).toMatchObject([{ id, look, place, room: null }])
    expect(comes.guests).toEqual([])
  })

  it("sits in their seat with what they wait for, and gets up from it", () => {
    const [{ seat, bar }] = townIn(sits)
    const [guest] = seenIn(sits)
    expect(guest).toMatchObject({ plan: "sit", seat, bar })
    expect(isInSeat(guest)).toBe(true)
    const since = sits.step - 5
    const [up] = seenIn(waitingFromTown({ does: "rises", since }))
    expect(isRising(up.doing)).toBe(true)
  })

  it("is the same picture for the same state, and none without anybody", () => {
    expect(asSeen(world, sits, CONFIG)).toBe(asSeen(world, sits, CONFIG))
    const empty = emptyEvening()
    expect(asSeen(world, empty, CONFIG)).toBe(empty)
  })
})
