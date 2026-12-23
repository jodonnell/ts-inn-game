import { describe, expect, it } from "vitest"
import { panelsAlong, stretches } from "@/src/render/layout"

describe("panels along a wall", () => {
  const wall = { from: 1, to: 25 }
  const doors = [
    { from: 11.2, to: 12.8 },
    { from: 3.2, to: 4.8 },
  ]

  it("leave the doors free, from one end of the wall to the other", () => {
    expect(stretches(wall, [])).toEqual([wall])
    expect(stretches(wall, doors)).toEqual([
      { from: 1, to: 3.2 },
      { from: 4.8, to: 11.2 },
      { from: 12.8, to: 25 },
    ])
    // A door at the very end, or past it, leaves nothing there.
    expect(stretches({ from: 3.5, to: 11.2 }, doors)).toEqual([
      { from: 4.8, to: 11.2 },
    ])
  })

  it("are as wide as each other, and about as wide as asked for", () => {
    for (const length of [0.5, 1, 2.2, 6.4, 12.2]) {
      const panels = panelsAlong({ from: 2, to: 2 + length }, 0.6)
      expect(panels[0].from).toBe(2)
      expect(panels.at(-1)!.to).toBeCloseTo(2 + length)
      panels.forEach(({ from, to }, index) => {
        expect(to - from).toBeCloseTo(length / panels.length)
        expect(to - from).toBeGreaterThan(0.4)
        expect(to - from).toBeLessThan(0.8)
        if (index > 0) expect(from).toBeCloseTo(panels[index - 1].to)
      })
    }
  })

  it("leave out what is too narrow for one", () => {
    expect(panelsAlong({ from: 2, to: 2.2 }, 0.6)).toEqual([])
  })
})
