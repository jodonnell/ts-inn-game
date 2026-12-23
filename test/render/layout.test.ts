import { describe, expect, it } from "vitest"
import { layBoards, panelsAlong, stretches } from "@/src/render/layout"

describe("floor boards", () => {
  const floor = { ...{ rows: 20, length: 8 }, ...{ shortest: 1, longest: 2.6 } }
  const rows = layBoards(floor)

  it("fill each row end to end, and go on where the floor is repeated", () => {
    expect(rows).toHaveLength(20)
    for (const row of rows) {
      row.forEach(({ to }, index) => {
        const next = row[index + 1]?.from ?? row[0].from + floor.length
        expect(to).toBeCloseTo(next)
      })
    }
  })

  it("are of many lengths, with none too short or too long", () => {
    const lengths = rows.flat().map(({ from, to }) => to - from)
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(1 - 1e-9)
    expect(Math.max(...lengths)).toBeLessThanOrEqual(2.6 + 1e-9)
    expect(
      new Set(lengths.map((each) => each.toFixed(2))).size,
    ).toBeGreaterThan(20)
  })

  it("never end beside an end in the next row", () => {
    rows.forEach((row, index) => {
      const next = rows[(index + 1) % rows.length]
      for (const { from } of row) {
        for (const other of next) {
          const apart = Math.abs(from - other.from) % floor.length
          const nearest = Math.min(apart, floor.length - apart)
          expect(nearest).toBeGreaterThan(0.15)
        }
      }
    })
  })

  it("lie the same every time, each with a look of its own", () => {
    expect(layBoards(floor)).toEqual(rows)
    const looks = rows.flat().map(({ look }) => look)
    expect(new Set(looks).size).toBe(looks.length)
    for (const look of looks) {
      expect(look).toBeGreaterThanOrEqual(0)
      expect(look).toBeLessThan(1)
    }
  })
})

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
