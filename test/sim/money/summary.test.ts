import { describe, expect, it } from "vitest"
import type { Evening } from "./game"
import { compare, earnsBack, statsOf, tablesOf, type Run } from "./summary"

const evening = (day: number, more: Partial<Evening> = {}): Evening => ({
  ...{ day, money: 0, owed: 0, taken: 100, fullPrice: 200, toCome: 0 },
  ...{ prices: [200], stars: [2], reasons: ["sawCobwebs"], bought: [] },
  ...{ rooms: 3, slept: 3, undone: 0, mud: 0, turnedAway: 0, gaveUp: 0 },
  ...{ idle: 100, pots: 1 },
  ...more,
})
/** Runs over two seeds, in which a variant ends with so much. */
const runs = (variant: string, ends: readonly number[]): Run[] =>
  ends.map((end, seed) => ({
    ...{ level: "average", seed, variant },
    evenings: [2, 3, 4, 5].map((day) =>
      evening(day, end < 0 ? { owed: -end } : { money: end }),
    ),
  }))
const first: Run[] = [0, 1].map((seed) => ({
  ...{ level: "average", seed, variant: "start" },
  evenings: [evening(0), evening(1)],
}))

describe("the summary of games", () => {
  it("tells the mean of some numbers, and how far they spread", () => {
    expect(statsOf([1, 3])).toMatchObject({ count: 2, mean: 2, least: 1 })
    expect(statsOf([1, 3]).spread).toBeCloseTo(Math.SQRT2)
    expect(statsOf([1, 3]).error).toBeCloseTo(1)
  })

  it("compares the same seeds, with something and without it", () => {
    const all = [...runs("nothing", [0, 100]), ...runs("shoes", [40, 180])]
    const found = compare(all, "average", "shoes", "nothing")
    expect(found).toMatchObject({ count: 2, mean: 60, better: 2 })
  })

  it("counts debt as money that isn't there", () => {
    const all = [...runs("nothing", [-50]), ...runs("shoes", [10])]
    expect(compare(all, "average", "shoes", "nothing").mean).toBe(60)
  })

  it("leaves out seeds that only one of them has", () => {
    const all = [...runs("nothing", [0]), ...runs("shoes", [40, 1000])]
    expect(compare(all, "average", "shoes", "nothing")).toMatchObject({
      count: 1,
      mean: 40,
    })
  })

  it("tells after how many days a price is back, or that it never is", () => {
    expect(earnsBack(200, 50)).toBe(4)
    expect(earnsBack(200, 0)).toBeNull()
    expect(earnsBack(200, -5)).toBeNull()
  })

  it("puts on how many games it rests with every number", () => {
    const tables = tablesOf([...first, ...runs("3 rooms", [0, 100])])
    expect(tables).toContain("2 games")
    expect(tables).toContain("Sunday")
    expect(tables).toContain("### What more rooms bring")
  })
})
