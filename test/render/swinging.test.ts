import { describe, expect, it } from "vitest"
import { createSwings, SWING_SECONDS } from "@/src/render/swinging"

describe("a door that is there only since the last picture", () => {
  it("is as it is at once, as none has seen it any other way", () => {
    const swings = createSwings()
    const soon = 1 + SWING_SECONDS / 10
    swings.at({ old: false }, 1)
    const openOf = swings.at({ old: true, shut: false, open: true }, soon)
    expect(openOf("old")).toBeLessThan(1)
    expect([openOf("shut"), openOf("open")]).toEqual([0, 1])
  })
})
