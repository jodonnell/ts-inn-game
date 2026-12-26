import { describe, expect, it } from "vitest"
import { heardFrom, SLOT } from "@/src/outside/combat/sim/raid/hearing"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import type { Rect } from "@/src/shared/sim/places"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { EMPTY, quietYard, runner, spitter, TILE } from "../yard/play"

const EAR = EMPTY.starts[0]
const yardWith = (tiles: number, mood: Mood, make = runner): Yard => {
  const at = { x: EAR.x + tiles * TILE, y: EAR.y }
  const mind = { ...mindAt({ ...at, wanders: 0 }, 0), mood }
  const foe: Foe = make(at.x, at.y, { mind })
  return { ...quietYard(), arena: "street", foes: { foe } }
}
/** All that is heard of them within so many slots. */
const within = (yard: Yard, slots = 40, ground = EMPTY) =>
  Array.from({ length: slots }, (_, i) =>
    heardFrom(ground, yard, i * SLOT, EAR),
  ).flat()

describe("what one hears of who is about", () => {
  it("is a suitcase on its wheels, or somebody who shuffles", () => {
    const kinds = (yard: Yard) => within(yard).map(({ sound }) => sound)
    expect(kinds(yardWith(4, "wanders"))).toContain("wheels")
    expect(kinds(yardWith(4, "wanders", spitter))).toContain("shuffles")
    expect(kinds(yardWith(4, "wanders", spitter))).not.toContain("wheels")
    expect(kinds(yardWith(4, "dozes"))).toContain("snores")
    expect(kinds(yardWith(4, "dozes"))).not.toContain("wheels")
  })

  it("is told of often enough that nobody comes near without it", () => {
    for (const mood of ["wanders", "looks", "seeks", "chases"] as const)
      for (let i = 0; i < 40; i += 1)
        expect(within(yardWith(4, mood), 1 + i).length).toBeGreaterThan(i / 2)
  })

  it("is less the further away it is, and nothing in the end", () => {
    const loud = (tiles: number) =>
      Math.max(0, ...within(yardWith(tiles, "wanders")).map((all) => all.loud))
    expect(loud(2)).toBeGreaterThan(loud(6))
    expect(loud(6)).toBeGreaterThan(0)
    expect(loud(30)).toBe(0)
  })

  it("is less from behind a wall", () => {
    const wall: Rect = {
      ...{ x: EAR.x + TILE, y: EAR.y - 5 * TILE },
      ...{ width: TILE / 2, height: 10 * TILE },
    }
    const walled = { ...EMPTY, things: [wall as never] }
    const yard = yardWith(5, "wanders")
    const [open, muffled] = [EMPTY, walled].map(
      (ground) => within(yard, 40, ground)[0].loud,
    )
    expect(muffled).toBeLessThan(open)
    expect(muffled).toBeGreaterThan(0)
  })

  it("is the same for as long as it lasts, and for both windows", () => {
    const yard = yardWith(4, "wanders")
    expect(heardFrom(EMPTY, yard, 3 * SLOT + 1, EAR)).toEqual(
      heardFrom(EMPTY, yard, 3 * SLOT + 2, EAR),
    )
  })
})
