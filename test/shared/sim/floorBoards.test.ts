import { describe, expect, it } from "vitest"
import { layBoards } from "@/src/shared/sim/floorBoards"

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
