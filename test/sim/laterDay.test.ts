import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { isAsleep } from "@/src/sim/beds"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

const players = ["ann", "bob"]

describe("a game that begins on a later day", () => {
  it("begins shortly before the choir comes, with guests asleep", () => {
    const start = laterDay(world, { seed: 1, players, event: "choir" })
    expect(stateOf(start, world)).toBe(start)
    expect(todayOf(start, CONFIG)).toBe(CONFIG.troubles.fromDay)
    expect(start.guests.filter(isAsleep).length).toBeGreaterThan(1)
    expect(start.choir).toBeUndefined()
    let state = start
    while (!state.choir && state.step < start.step + 60 * CONFIG.stepsPerSecond)
      state = tick(world, state, {})
    expect(state.choir).toBeDefined()
  })

  it("is on the day that is asked for, and knows its events", () => {
    const options = { seed: 1, players, event: "choir", day: 5 }
    expect(todayOf(laterDay(world, options), CONFIG)).toBe(5)
    expect(() => laterDay(world, { ...options, event: "opera" })).toThrow()
  })
})
