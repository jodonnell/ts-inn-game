import { expect, it } from "vitest"
import { buildTime } from "@/src/outside/town/render/buildTime"

const HALF_A_PICTURE = 1000 / 60 / 2

it("has a town built with nothing of it noticed at the inn, and faster behind the curtain", () => {
  const atInn = buildTime({ isOut: false, isReady: false, isNew: false })
  const behind = buildTime({ isOut: true, isReady: false, isNew: false })
  expect(atInn).toBeGreaterThan(0)
  expect(atInn).toBeLessThan(HALF_A_PICTURE)
  expect(behind).toBeGreaterThan(atInn)
  expect(behind).toBeLessThan(1000 / 60)
})

it("goes on aside with what only changes while one is out there", () => {
  const isAside = { isOut: true, isReady: true, isNew: true }
  expect(buildTime(isAside)).toBeLessThan(HALF_A_PICTURE)
})

it("is done before the first picture of a trip, whatever had begun at the inn", () => {
  const isLeft = { isOut: true, isReady: true, isNew: false }
  expect(buildTime(isLeft)).toBe(Infinity)
})
