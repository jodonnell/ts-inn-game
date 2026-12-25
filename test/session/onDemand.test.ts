import { describe, expect, it } from "vitest"
import { onDemand } from "@/src/session/onDemand"
import { stateOf } from "@/src/sim/check"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

describe("a game that starts right before an event", () => {
  it("is none without the name of one", () => {
    for (const name of [null, "", "toString", "funeral"])
      expect(onDemand(name, ["p1"], 1)).toBeUndefined()
  })

  it("has somebody come in to ask for a wedding, within seconds", () => {
    const start = onDemand("wedding", ["p1", "p2"], 1)!
    expect(start.players.map(({ id }) => id)).toEqual(["p1", "p2"])
    expect(stateOf(start, world)).toBe(start)
    let state = start
    for (let i = 0; i < 10 * CONFIG.stepsPerSecond; i += 1)
      state = tick(world, state, {})
    expect(state.wedding).toBeDefined()
    expect(stateOf(state, world)).toBe(state)
    // With time to get ready for it
    const now = minutesIntoDay(timeOf(state, CONFIG), CONFIG)
    expect(now).toBeLessThan(CONFIG.wedding.hour - 4 * 60)
  })
})
