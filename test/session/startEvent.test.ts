import { describe, expect, it } from "vitest"
import { isEvent, startOfEvent } from "@/src/session/startEvent"
import { isAsleep } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesAt, minutesIntoDay, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

/* The start of an event, to try it out: see startEvent.ts. */

describe("two singers, asked for", () => {
  const start = startOfEvent("two-singers", { seed: 1, players: ["p1", "p2"] })

  it("is known by its name", () => {
    expect(isEvent("two-singers")).toBe(true)
    for (const other of [null, "", "toString"])
      expect(isEvent(other)).toBe(false)
  })

  it("starts as players have got up, with everybody else asleep", () => {
    expect(stateOf(start, world)).toBe(start)
    const minute = minutesIntoDay(minutesAt(playStepAt(start), CONFIG), CONFIG)
    expect(minute).toBeGreaterThanOrEqual(CONFIG.bedtime.wakeAt)
    const others = start.guests.filter(({ duet }) => !duet)
    expect(others.length).toBeGreaterThan(1)
    expect(others.every(isAsleep)).toBe(true)
  })

  it("has both come in and sing within the hour, and be in bed after two", () => {
    let state = start
    let most = 0
    for (let i = 0; i < stepsIn(120, CONFIG); i += 1) {
      state = tick(world, state, {})
      const sing = state.guests.filter(({ tipsy }) => tipsy?.voice).length
      if (i < stepsIn(60, CONFIG)) most = Math.max(most, sing)
    }
    expect(most).toBe(2)
    expect(state.guests.filter(({ duet }) => duet).every(isAsleep)).toBe(true)
    expect(stateOf(state, world)).toBe(state)
  })
})
