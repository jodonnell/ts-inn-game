import { describe, expect, it } from "vitest"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { nearby } from "@/src/outside/combat/sim/yard/nearby"

const many = Array.from({ length: 300 }, (_, i) => ({
  x: chance(1, "x", i, 300_000),
  y: chance(1, "y", i, 300_000),
  width: 500 + chance(1, "width", i, 20_000),
  height: 500 + chance(1, "height", i, 20_000),
}))
const touches = (
  { x, y, width, height }: (typeof many)[number],
  [left, top, right, bottom]: readonly number[],
) => x < right && y < bottom && x + width > left && y + height > top

describe("what is near a place", () => {
  it("has all that is there, and far from everything that there is", () => {
    for (let i = 0; i < 200; i += 1) {
      const [x, y] = [chance(2, "x", i, 300_000), chance(2, "y", i, 300_000)]
      const box = [x, y, x + (i % 9) * 6000, y + (i % 5) * 6000] as const
      const found = nearby(many, ...box)
      const there = many.filter((each) => touches(each, box))
      for (const each of there) expect(found).toContain(each)
      expect(found.length).toBeLessThan(100)
    }
  })

  it("is everything where there is only little", () => {
    const few = many.slice(0, 10)
    expect(nearby(few, 0, 0, 1, 1)).toBe(few)
  })
})
