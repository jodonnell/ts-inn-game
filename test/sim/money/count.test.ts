import { describe, expect, it } from "vitest"
import { HOUR } from "../saturday"
import { emptyInn } from "../sallysDay"
import { countFrom, withTables } from "./count"
import type { Run } from "./summary"
import { VARIANTS } from "./variants"

describe("counting", () => {
  it("plays each variant from the same Saturday evening, and tells of each as it is done", () => {
    const told: Run[] = []
    const variants = VARIANTS.slice(0, 3)
    countFrom(
      emptyInn(0, 20 * HOUR),
      { level: "careless", seed: 3, variants, until: 1 },
      (run) => told.push(run),
    )
    expect(told.map(({ variant }) => variant)).toEqual([
      "start",
      ...variants.map(({ id }) => id),
    ])
    const [start, ...others] = told
    expect(start.evenings.map(({ day }) => day)).toEqual([0, 1])
    for (const { level, seed, evenings } of others) {
      expect({ level, seed }).toEqual({ level: "careless", seed: 3 })
      expect(evenings[0].day).toBe(1)
    }
  })

  it("puts its tables in a report, and leaves all else in it as it is", () => {
    const report =
      "before\n<!-- tables -->\nold\n<!-- end of tables -->\nafter\n"
    expect(withTables(report, "new")).toBe(
      "before\n<!-- tables -->\n\nnew\n\n<!-- end of tables -->\nafter\n",
    )
    expect(() => withTables("no place for them", "new")).toThrow()
  })
})
