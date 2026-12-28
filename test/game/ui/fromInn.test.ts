import { describe, expect, it } from "vitest"
import { AIR } from "@/src/game/sim/air"
import { nowOf } from "@/src/game/sim/weather"
import { bringsSurge } from "@/src/shared/sim/surge"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { calledFor } from "@/src/game/ui/fromInn"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { innOf } from "@/src/game/session/apart"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { isAtFrontDesk } from "@/src/sim/standing"
import type { Guest } from "@/src/sim/state"
import { after, atTime, begun, withTown } from "../sim/days"

/* What each is told of the other place, while one is out and the other minds the inn. */

const NOON = (24 + 12) * 60
const noon = atTime(begun(["ann", "bob"]), NOON)
/** With nothing at the inn that anybody has to see to. */
const calm = (state: WholeState): WholeState => {
  const { rings: _, ...phone } = state.phone
  void _
  return {
    ...{ ...state, phone, power: null },
    guests: state.guests.filter((guest) => !isAtFrontDesk(guest)),
  }
}
const lodger = noon.guests.find(({ room }) => room !== null)!
const stranger: Guest = { ...lodger, id: "stranger", room: null, plan: "wait" }
const ringing = (state: WholeState): WholeState => ({
  ...state,
  phone: { ...state.phone, rings: { by: lodger.id, since: state.step } },
})
const waiting = (state: WholeState): WholeState => ({
  ...state,
  guests: [...state.guests, stranger],
})

describe.each([
  ["ann", "bob"],
  ["bob", "ann"],
])("with %s out and %s at the inn", (out, home) => {
  const state = calm(goOut(noon, noon.town!, false, [out]))

  it("tells who is out what goes on at the inn, one thing at a time", () => {
    expect(calledFor(state, out)).toBeNull()
    expect(calledFor(waiting(state), out)).toBe("waits")
    expect(calledFor(cutPower(waiting(state)), out)).toBe("power")
    // The air goes with the power, so it is what is told of once it is bad.
    const bad = withTown(waiting(state), { air: AIR.badBelow - 1 })
    expect(calledFor(bad, out)).toBe("air")
    expect(calledFor(cutPower(bad), out)).toBe("air")
    const fine = withTown(waiting(state), { air: AIR.badBelow })
    expect(calledFor(fine, out)).toBe("waits")
    // What is over the soonest comes first.
    expect(calledFor(ringing(cutPower(waiting(state))), out)).toBe("rings")
  })

  it("tells who is out that somebody has fallen ill, or is taken away, for a while", () => {
    const told = (id: "feverComes" | "feverTaken") =>
      withTown(ringing(state), {
        events: { note: { id, room: lodger.room!, since: state.step } },
      })
    expect(calledFor(told("feverComes"), out)).toBe("ill")
    expect(calledFor(told("feverTaken"), out)).toBe("fetched")
    expect(calledFor(told("feverTaken"), home)).toBeNull()
  })

  it("tells who is out of a surge before all else, also if nobody minds the inn", () => {
    const surging = (from: WholeState, minutes: number) => {
      const at = Math.round(nowOf(from)) + minutes
      return { ...from, weather: bringsSurge(from.weather!, at) }
    }
    const both = goOut(noon, noon.town!)
    for (const from of [ringing(state), both]) {
      expect(calledFor(surging(from, 10), out)).toBe("turns")
      expect(calledFor(surging(from, -10), out)).toBe("surges")
    }
    expect(calledFor(surging(state, 10), home)).toBeNull()
  })

  it("calls nobody while the friend who minded it is gone", () => {
    const players = state.players.map((each) =>
      each.id === home ? { ...each, away: true as const } : each,
    )
    expect(calledFor(ringing({ ...state, players }), out)).toBeNull()
  })

  it("tells nobody of it who is at the inn", () => {
    expect(calledFor(ringing(state), home)).toBeNull()
  })

  /** As the inn is seen in the window of who is there. */
  const seen = (now: WholeState) => homeHudOf(innWorld, innOf(home)(now), home)!

  it("tells who is in that the other is out, and how much of their minute is left", () => {
    expect(seen(noon).friend).toBeNull()
    const { night } = state.town!
    const seconds = Math.ceil(outdoorsLeft(night!, out) / 20)
    expect(seen(state).friend).toEqual({ seconds, isDown: false })
    const spent = { [out]: 200 }
    const later = withTown(state, { night: { ...night!, spent } })
    expect(seen(later).friend!.seconds).toBe(seconds - 10)
  })

  it("tells them that the other is down", () => {
    const { fighters } = state.yard!
    const down = { since: state.step, helped: 0 }
    const fallen: WholeState = {
      ...state,
      yard: {
        ...state.yard!,
        fighters: { [out]: { ...fighters[out], hearts: 0, down } },
      },
    }
    expect(seen(fallen).friend!.isDown).toBe(true)
    expect(seen(after(noon, 1)).friend).toBeNull()
  })
})

it("tells nothing to who plays alone, as ever", () => {
  const alone = atTime(begun(["ann"]), NOON)
  const out = goOut(alone, alone.town!)
  expect(calledFor(ringing(out), "ann")).toBeNull()
})
