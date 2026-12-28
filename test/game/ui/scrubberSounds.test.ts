import { describe, expect, it } from "vitest"
import { listenTo, RATE } from "../../shared/ui/listening"

/* The hum of the scrubber, that scripts/make-scrubber.mjs makes: what can be told about it without listening. */

describe("the hum of the scrubber", () => {
  const samples = listenTo("scrubber")
  const peakOf = (all: readonly number[]) =>
    all.reduce((most, each) => Math.max(most, Math.abs(each)), 0)

  it("lasts a few seconds, and is never clipped", () => {
    expect(samples.length / RATE).toBeGreaterThan(3)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.95)
  })

  it("goes on from its end to its start without a click", () => {
    const [seam, ...jumps] = samples.map((each, i) =>
      Math.abs(each - samples.at(i - 1)!),
    )
    expect(seam).toBeLessThan(0.75 * peakOf(jumps))
  })
})
