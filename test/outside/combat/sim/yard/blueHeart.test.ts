import { describe, expect, it } from "vitest"
import { laidLow } from "@/src/outside/combat/sim/yard/hurting"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { createYardWatch } from "@/src/outside/combat/sim/yard/happenings"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { played, quietYard, runner, TILE, withFighter } from "./play"

/* A blue heart is worn over the others, and is the first to go. */

const { hearts, spared } = YARD.fighter
const start = quietYard()
const { ann } = start.fighters
/** Until the first hit, and as long after it as that spares them. */
const meets = (blue: Yard["fighters"][string]["blue"]): readonly Yard[] => {
  const all = played(
    {
      ...withFighter(start, { blue }),
      foes: { foe: runner(ann.x + 4 * TILE, ann.y) },
    },
    60,
  )
  const hurt = all.findIndex(({ fighters }) => fighters.ann.hurt !== undefined)
  return all.slice(0, hurt + spared)
}

describe("a blue heart", () => {
  it("is taken by a hit in place of a red one, which spares them as any does", () => {
    const all = meets({ left: 1, most: 1 })
    const hurt = all.findIndex(({ fighters }) => fighters.ann.blue?.left === 0)
    expect(hurt).toBeGreaterThan(0)
    expect(all[hurt].fighters.ann.hurt).toBe(hurt + 1)
    const later = all[Math.min(hurt + spared, all.length) - 1].fighters.ann
    expect(later.hearts).toBe(hearts)
    expect(later.blue).toEqual({ left: 0, most: 1 })
  })

  it("goes one at a time, and once broken it helps nobody", () => {
    const twice = meets({ left: 2, most: 2 }).at(-1)!.fighters.ann
    expect(twice).toMatchObject({ hearts, blue: { left: 1, most: 2 } })
    const broken = meets({ left: 0, most: 1 }).at(-1)!.fighters.ann
    expect(broken.hearts).toBeLessThan(hearts)
  })

  it("is still theirs as they lie there", () => {
    const low = laidLow({ ...ann, blue: { left: 0, most: 1 } }, 5)
    expect(low.blue).toEqual({ left: 0, most: 1 })
  })

  it("is heard as it breaks", () => {
    const watch = createYardWatch()
    const told = meets({ left: 1, most: 1 }).flatMap((yard, i) =>
      watch(yard, i + 1),
    )
    expect(told.filter(({ kind }) => kind === "hurt")).toHaveLength(1)
  })
})
