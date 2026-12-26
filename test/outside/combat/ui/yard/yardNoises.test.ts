import { describe, expect, it } from "vitest"
import { NOISES } from "@/src/outside/combat/ui/yard/noises"
import { heightOf, listenTo, RATE } from "../../../../shared/ui/listening"

/* What the fight sounds like, as scripts/make-yard.mjs makes it. */

const fileOf = (name: string) => `yard-${name}`
const names = Object.keys(NOISES)

describe("each sound of the yard", () => {
  it.each(names)(
    "%s is short, never clipped, and silent at its ends",
    (name) => {
      const samples = listenTo(fileOf(name))
      const most = samples.reduce(
        (top, each) => Math.max(top, Math.abs(each)),
        0,
      )
      expect(samples.length / RATE).toBeLessThan(2.6)
      expect(most).toBeGreaterThan(0.4)
      expect(most).toBeLessThan(0.95)
      for (const each of [samples[0], ...samples.slice(-RATE / 200)])
        expect(Math.abs(each)).toBeLessThan(0.02)
    },
  )

  it("has a shot that is there at once, and over before the next but one", () => {
    const samples = listenTo(fileOf("shot"))
    const loudest = samples.reduce(
      (top, each, i) => (Math.abs(each) > Math.abs(samples[top]) ? i : top),
      0,
    )
    expect(loudest / RATE).toBeLessThan(0.02)
    expect(samples.length / RATE).toBeLessThan(0.45)
  })

  it("has a spit that can't be taken for a hit", () => {
    const [spit, hit] = ["spit", "hit"].map((name) =>
      heightOf(listenTo(fileOf(name))),
    )
    expect(Math.max(spit, hit) / Math.min(spit, hit)).toBeGreaterThan(1.3)
  })
})
