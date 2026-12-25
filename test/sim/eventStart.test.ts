import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { EVENTS, startOfEvent } from "@/src/sim/eventStart"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

it.each(EVENTS)("begins a game on a later day, just before: %s", (event) => {
  for (const seed of [1, 2, 3]) {
    const start = startOfEvent(world, event, { seed, players: ["ann"] })
    expect(stateOf(start, world)).toBe(start)
    expect(dayOf(timeOf(start, CONFIG), CONFIG)).toBeGreaterThanOrEqual(
      CONFIG.troubles.fromDay,
    )
    let state = start
    // Well within a minute
    for (let i = 0; i < 20 * CONFIG.stepsPerSecond; i += 1) {
      state = tick(world, state, {})
      if (state.lockedIn) break
    }
    expect(state.lockedIn).not.toBeNull()
    expect(stateOf(state, world)).toBe(state)
  }
})
