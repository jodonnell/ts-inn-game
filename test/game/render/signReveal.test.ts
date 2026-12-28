import { describe, expect, it } from "vitest"
import { revealAt } from "@/src/game/render/signReveal"
import { OPENING } from "@/src/game/sim/config"
import { GAME_NAME } from "@/src/ui/gameName"

/* How the sign at the road spells the name of the game, which is what it says. */

const { arrives, lights, letters, drops, blazes, fades } = OPENING.title
const litAt = (steps: number, isCalm = false) =>
  revealAt(steps, isCalm).letters.filter((level) => level > 0).length

describe("the sign that spells the name of the game", () => {
  it("says just that", () => {
    expect(OPENING.title.spells).toBe(GAME_NAME.toUpperCase())
  })

  it("is all dark until the picture has been there for a moment", () => {
    expect(lights).toBeGreaterThan(arrives)
    expect(revealAt(lights - 1, false)).toEqual({
      ...{ letters: [...GAME_NAME].map(() => 0), glow: 0 },
    })
  })

  it("lights up letter by letter, from the first on", () => {
    const all = [...GAME_NAME].map((_, i) => lights + i * letters)
    expect(all.map((steps) => litAt(steps))).toEqual(all.map((_, i) => i + 1))
    expect(revealAt(lights, false).letters[0]).toBeGreaterThan(0)
    expect(all.at(-1)).toBeLessThan(drops)
  })

  it("goes out once more, and is back brighter than ever, to stay", () => {
    expect(litAt(drops)).toBe(0)
    expect(litAt(blazes - 1)).toBe(0)
    const [first, last] = [blazes, fades].map((at) => revealAt(at, false).glow)
    expect(first).toBeGreaterThan(last)
    expect(last).toBeGreaterThan(2 * revealAt(drops - 1, false).glow)
    for (let at = blazes; at < fades; at += 1)
      expect(litAt(at)).toBe(GAME_NAME.length)
  })

  it("throws more light around it with each letter", () => {
    const glows = [0, 3, 6].map(
      (i) => revealAt(lights + i * letters, false).glow,
    )
    expect(glows).toEqual(glows.toSorted((one, other) => one - other))
  })

  it("never goes out or flares with reduced motion", () => {
    let before = 0
    for (let at = lights; at < fades; at += 1) {
      const { glow } = revealAt(at, true)
      expect(glow).toBeGreaterThanOrEqual(before)
      before = glow
    }
    expect(before).toBeCloseTo(revealAt(fades, false).glow, 1)
  })
})
