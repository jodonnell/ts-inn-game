import { describe, expect, it } from "vitest"
import { swellOf } from "@/src/shared/render/surge"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { bringsSurge, SURGE } from "@/src/shared/sim/surge"
import { STEPS_PER_MINUTE } from "@/src/shared/sim/weather"

/* How the light swells as a surge comes, wherever it is seen. */

const AT = 700
const weather = bringsSurge({ seed: 5 }, AT)
const [WARNS, LASTS] = [SURGE.warns, SURGE.lasts].map(
  (steps) => steps / STEPS_PER_SECOND,
)
const PICTURES = 60
/** In every picture, from some seconds after its beginning until others. */
const between = (from: number, to: number, isCalm = false) =>
  Array.from({ length: Math.round((to - from) * PICTURES) }, (_, i) => {
    const seconds = from + i / PICTURES
    const now = AT + (seconds * STEPS_PER_SECOND) / STEPS_PER_MINUTE
    return swellOf(weather, now, isCalm)
  })
const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / all.length

describe("the light of a surge", () => {
  it("isn't there but for one", () => {
    expect(Math.max(...between(-WARNS - 20, -WARNS))).toBe(0)
    expect(Math.max(...between(LASTS, LASTS + 20))).toBe(0)
    expect(swellOf(undefined, AT, false)).toBe(0)
  })

  it("is seen soon after it is told of, gets stronger, and is strongest in it", () => {
    for (const isCalm of [false, true]) {
      expect(Math.max(...between(-WARNS, -WARNS + 5, isCalm))).toBeGreaterThan(
        0.1,
      )
      const [early, late, on] = [
        between(-WARNS, -WARNS / 2, isCalm),
        between(-WARNS / 2, 0, isCalm),
        between(3, LASTS - 3, isCalm),
      ].map(mean)
      expect(late).toBeGreaterThan(1.3 * early)
      expect(on).toBeGreaterThan(1.5 * late)
      expect(Math.max(...between(-WARNS, LASTS, isCalm))).toBeLessThanOrEqual(1)
    }
  })

  it("never flickers, and swells evenly with reduced motion", () => {
    const all = between(-WARNS - 1, LASTS + 1)
    const peaks = (of: readonly number[]) =>
      of.flatMap((here, i) =>
        here > of[i - 1] && here >= of[i + 1] ? [i / PICTURES] : [],
      )
    const gaps = peaks(all).flatMap((at, i, of) => (i ? [at - of[i - 1]] : []))
    expect(gaps.length).toBeGreaterThan(10)
    // Far fewer than three in a second
    expect(Math.min(...gaps)).toBeGreaterThan(1)
    const steps = all.slice(1).map((each, i) => Math.abs(each - all[i]))
    expect(Math.max(...steps)).toBeLessThan(0.03)
    expect(peaks(between(-WARNS - 1, LASTS + 1, true)).length).toBeLessThan(2)
  })
})
