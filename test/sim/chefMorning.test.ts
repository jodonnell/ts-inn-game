import { describe, expect, it } from "vitest"
import { ordersIn } from "@/src/sim/breakfast"
import { stateOf } from "@/src/sim/check"
import { chefMorning } from "@/src/sim/chefMorning"
import { timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { CHEF } from "@/src/sim/hiring"
import { wagesOf } from "@/src/sim/money"
import { isOnPass } from "@/src/sim/pass"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

const players = ["ann", "bob"]

describe("a game that begins as the chef comes in", () => {
  const state = chefMorning(world, { seed: 1, players })

  it("is one like any other, with a kitchen, orders and players who are up", () => {
    expect(stateOf(state, world)).toBe(state)
    expect(ordersIn(state).length).toBeGreaterThanOrEqual(3)
    expect(state.players.every(({ inBed }) => inBed === undefined)).toBe(true)
    const today = todayOf(state, CONFIG)
    expect(wagesOf(state, today, CONFIG).today).toBeGreaterThanOrEqual(
      CONFIG.chef.perDay,
    )
  })

  it("can be on a later day", () => {
    const from = todayOf(state, CONFIG) + 1
    const later = chefMorning(world, { seed: 1, players, from })
    expect(todayOf(later, CONFIG)).toBe(from)
  })

  it("has breakfasts ready before long", () => {
    let now = state
    const ends = timeOf(state, CONFIG) + 90
    /** One is on the counter, and he has none in his hands. */
    const isReady = ({ trays }: typeof state) =>
      Object.values(trays).some((tray) => isOnPass(world, tray, CONFIG)) &&
      !JSON.stringify(trays).includes(`"by":"${CHEF}"`)
    while (timeOf(now, CONFIG) < ends && !isReady(now))
      now = tick(world, now, {})
    expect(now.chef?.here).toBeDefined()
    expect(isReady(now)).toBe(true)
  })
})
