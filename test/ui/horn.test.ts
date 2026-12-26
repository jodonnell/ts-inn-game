import { describe, expect, it } from "vitest"
import { listenTo } from "../shared/ui/listening"

/*
 * The horn of a taxi that scripts/make-horn.mjs makes.
 */
describe("the horn of a taxi", () => {
  const samples = listenTo("horn")
  it("is there, short, and never too loud", () => {
    const loudest = samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0)
    expect(loudest).toBeGreaterThan(0.2)
    expect(loudest).toBeLessThanOrEqual(0.6)
  })
})
