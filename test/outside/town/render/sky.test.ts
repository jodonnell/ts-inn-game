import { expect, it } from "vitest"
import { DAY } from "@/src/outside/town/sim/hours"
import { dawnAfter, dawnAt, rainOn, skyAt } from "@/src/outside/town/render/sky"

it("is dark as one goes out, and day by when all come home", () => {
  expect(dawnAt(DAY.evening)).toBe(0)
  expect(dawnAt(DAY.dawn)).toBe(1)
})

it("dawns a little before one is warned of it, and more from then on", () => {
  const warned = dawnAt(DAY.warns)
  expect(warned).toBeGreaterThan(0)
  expect(warned).toBeLessThan(dawnAt((DAY.warns + DAY.dawn) / 2))
})

it("dawns on a stroll too, for who stays out long", () => {
  expect(dawnAfter(0)).toBe(0)
  expect(dawnAfter(60 * 60)).toBe(1)
})

it("gets lighter as it dawns", () => {
  expect(skyAt(0, 0, 1).light).toBeGreaterThan(skyAt(0, 0, 0).light)
})

it("is dry on the first night out", () => {
  expect(rainOn(1)).toBe(0)
  expect(skyAt(1, 0, 0).rain).toBe(0)
})
