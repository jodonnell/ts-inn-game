import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isTruckToCome } from "@/src/sim/garbage"
import { garbageMorning } from "@/src/sim/garbageMorning"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

const players = ["ann", "bob"]

describe("a game that begins before the garbage truck comes", () => {
  const state = garbageMorning(world, { seed: 1, players })

  it("is one like any other, on a later day, with guests and rubbish in the inn", () => {
    expect(stateOf(state, world)).toBe(state)
    expect(state.players.map(({ id }) => id)).toEqual(players)
    expect(todayOf(state, CONFIG)).toBeGreaterThan(CONFIG.garbage.fromDay)
    expect(state.guests.length).toBeGreaterThan(1)
    expect(Object.values(state.cans)[0]).toBeGreaterThan(1)
  })

  it("has the truck come in under a minute, but not at once", () => {
    let now = state
    while (isTruckToCome(now, CONFIG)) now = tick(world, now, {})
    const seconds = (now.step - state.step) / CONFIG.stepsPerSecond
    expect(seconds).toBeGreaterThan(20)
    expect(seconds).toBeLessThan(60)
  })
})
