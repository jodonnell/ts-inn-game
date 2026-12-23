import { expect, it } from "vitest"
import { daylightAt } from "@/src/render/daylight"
import { withHeadlights } from "@/src/render/headlights"
import { CONFIG } from "@/src/sim/config"
import type { EndingMoment } from "@/src/sim/ending"

const evening = daylightAt(CONFIG.ending.from)
const at = (share: number, isCalm = false) =>
  withHeadlights(evening, { part: "headlights", seconds: 0, share }, isCalm)
const shares = Array.from({ length: 41 }, (_, i) => i / 40)

it("leaves the light as it is but while headlights sweep over the windows", () => {
  const later: EndingMoment = { part: "comesIn", seconds: 0, share: 0 }
  expect(withHeadlights(evening, null, false)).toBe(evening)
  expect(withHeadlights(evening, later, false)).toBe(evening)
})

it("comes up from nothing and goes again, with the windows bright meanwhile", () => {
  for (const share of [0, 1]) {
    expect(at(share).sun.strength).toBeCloseTo(0)
    expect(at(share).pane).toEqual(evening.pane)
  }
  const { sun, pane } = at(0.5)
  expect(sun.strength).toBeGreaterThan(daylightAt(12 * 60).sun.strength)
  expect(pane.low.r).toBeGreaterThan(evening.pane.low.r)
})

it("sweeps from one side to the other, always into the room", () => {
  const across = shares.map((share) => at(share).shift.x)
  expect(across[0]).toBeLessThan(0)
  expect(across.at(-1)).toBeGreaterThan(0)
  expect(across).toEqual(across.toSorted((a, b) => a - b))
  expect(across).not.toContain(0)
  for (const share of shares) expect(at(share).shift.z).toBeGreaterThan(0)
})

it("stays in one place with reduced motion, and is fainter", () => {
  expect(new Set(shares.map((share) => at(share, true).shift.x)).size).toBe(1)
  expect(at(0.5, true).sun.strength).toBeLessThan(at(0.5).sun.strength)
})
