import { describe, expect, it } from "vitest"
import { isBarOpen, isBarSeat, isBarTime, whoIsInBar } from "@/src/sim/bar"
import { firstBarNight } from "@/src/sim/barTryOut"
import { stateOf } from "@/src/sim/check"
import { timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

const players = ["ann", "bob"]

describe("a game that begins as the bar opens", () => {
  const state = firstBarNight(world, { seed: 1, players })

  it("is one like any other, with the bar and the kitchen bought, and players in the bar", () => {
    expect(stateOf(state, world)).toBe(state)
    expect(isBarOpen(state, CONFIG)).toBe(true)
    expect(isKitchenOpen(state, CONFIG)).toBe(true)
    expect(whoIsInBar(world, state).map(({ id }) => id)).toEqual(players)
    expect(isBarTime(timeOf(state, CONFIG), CONFIG)).toBe(false)
    const rooms = new Set(state.guests.map(({ room }) => room))
    expect(rooms.size).toBeGreaterThan(3)
  })

  it("can be on a later evening", () => {
    const from = todayOf(state, CONFIG) + 1
    const later = firstBarNight(world, { seed: 1, players, from })
    expect(todayOf(later, CONFIG)).toBeGreaterThanOrEqual(from)
  })

  it("has the first guests sit down there within a minute", () => {
    let now = state
    const isThere = () =>
      now.guests.some(
        ({ seat, plan }) => plan === "sit" && isBarSeat(world, seat),
      )
    while (!isThere() && now.step < state.step + 60 * CONFIG.stepsPerSecond)
      now = tick(world, now, {})
    expect(isThere()).toBe(true)
  })
})
