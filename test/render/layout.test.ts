import { describe, expect, it } from "vitest"
import {
  layBoards,
  panelsAlong,
  parquetAt,
  stretches,
} from "@/src/render/layout"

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

describe("parquet", () => {
  /** In blocks four times as long as wide, each cell as wide as a block. */
  const at = (x: number, y: number) => parquetAt(x, y, 4)

  it("has blocks lie both ways, each one whole", () => {
    const cells = new Map<string, { x: number; y: number; along: number }[]>()
    for (let x = 0; x < 24; x += 1) {
      for (let y = 0; y < 24; y += 1) {
        const block = at(x, y)
        const key = `${block.x},${block.y},${block.isUpright}`
        cells.set(key, [
          ...(cells.get(key) ?? []),
          { x, y, along: block.along },
        ])
      }
    }
    const whole = [...cells].filter(([, { length }]) => length === 4)
    const upright = whole.filter(([key]) => key.endsWith("true"))
    expect(upright.length).toBeGreaterThan(30)
    expect(whole.length - upright.length).toBeGreaterThan(30)
    for (const [key, block] of whole) {
      expect(block.map(({ along }) => along).sort()).toEqual([0, 1, 2, 3])
      const across = key.endsWith("true") ? "x" : "y"
      expect(new Set(block.map((cell) => cell[across])).size).toBe(1)
    }
    // Others are cut off by the edge of this piece of floor, and none is longer.
    expect(Math.max(...[...cells.values()].map(({ length }) => length))).toBe(4)
  })

  it("comes again after two lengths, either way", () => {
    for (const [x, y] of [
      [0, 0],
      [3, 1],
      [6, 5],
    ]) {
      const { along, isUpright } = at(x, y)
      expect(at(x + 8, y)).toMatchObject({ along, isUpright })
      expect(at(x, y + 8)).toMatchObject({ along, isUpright })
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
