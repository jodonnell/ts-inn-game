import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { fineOf, moneyOf, withCost } from "@/src/sim/money"
import { HOUR } from "../saturday"
import { innAt } from "./playing"

const DAY_NOW = 9

describe("what a story costs the inn at once", () => {
  const inn = { ...innAt(12 * HOUR, { day: DAY_NOW }), takenBefore: 100 }

  it("leaves that much less, and never less than nothing", () => {
    expect(moneyOf(withCost(inn, 30))).toBe(70)
    expect(moneyOf(withCost(inn, 300))).toBe(0)
    expect(withCost(inn, 0)).toBe(inn)
    expect(withCost({ ...inn, takenBefore: 0 }, 30).spent).toEqual(inn.spent)
  })

  it("isn't taken for a fine of the inspector that has been paid", () => {
    const inspections = [{ day: DAY_NOW, at: inn.step, found: {}, fine: 40 }]
    const fined = { ...withCost(inn, 30), inspections }
    expect(fineOf(fined, DAY_NOW, CONFIG).due).toBe(40)
  })
})
