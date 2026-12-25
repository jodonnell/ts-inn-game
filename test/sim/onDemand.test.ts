import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { onDemand } from "@/src/sim/onDemand"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

describe("an event on demand", () => {
  it("is nothing for one that there isn't", () => {
    for (const id of [null, "", "toString"])
      expect(onDemand(world, id, { seed: 1, players: ["p1"] })).toBeUndefined()
  })

  it("has the alarm clocks go off soon, and is a game like any other", () => {
    let state = onDemand(world, "alarms", { seed: 1, players: ["p1", "p2"] })!
    expect(state.players.map(({ id }) => id)).toEqual(["p1", "p2"])
    expect(stateOf(state, world)).toBe(state)
    let rung = 0
    let heard = 0
    for (let i = 0; i < stepsIn(26 * 60, CONFIG); i += 1) {
      const next = tick(world, state, {})
      next.clocks?.all.forEach(({ rings }, clock) => {
        if (rings !== undefined && !state.clocks?.all[clock].rings) rung += 1
      })
      if (i % 500 === 0) expect(stateOf(next, world)).toBe(next)
      heard = Math.max(
        heard,
        next.guests.filter(({ heardAlarm }) => heardAlarm).length,
      )
      state = next
    }
    // One after another, all day long and on the next, but for the last
    expect(rung).toBe(CONFIG.troubles.alarms.hours.length)
    expect(heard).toBeGreaterThan(1)
    expect(state.guests.some(({ named }) => named)).toBe(false)
  })
})
