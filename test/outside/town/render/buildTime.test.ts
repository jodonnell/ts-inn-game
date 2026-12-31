import { expect, it } from "vitest"
import { buildTime } from "@/src/outside/town/render/buildTime"

const HALF_A_PICTURE = 1000 / 60 / 2

it("has a town built with nothing of it noticed indoors, and faster behind the curtain", () => {
  const indoors = buildTime(false)
  const behind = buildTime(true)
  expect(indoors).toBeGreaterThan(0)
  expect(indoors).toBeLessThan(HALF_A_PICTURE)
  expect(behind).toBeGreaterThan(indoors)
  expect(behind).toBeLessThan(1000 / 60)
})
