import { describe, expect, it } from "vitest"
import { createLife, rhythmOf } from "@/src/render/life"
import { standing, type Stance } from "@/src/shared/render/stance"

/** Someone for this many seconds, in 60 pictures each. */
const watch = (
  id: string,
  seconds: number,
  isAtRest = true,
  isCalm = false,
) => {
  const live = createLife(rhythmOf(id))
  return Array.from({ length: seconds * 60 }, (_, i) =>
    live(standing(), isAtRest, i / 60, isCalm),
  )
}
const rangeOf = (stances: Stance[], part: (stance: Stance) => number) => {
  const all = stances.map(part)
  return Math.max(...all) - Math.min(...all)
}
/** When the eyes close, in seconds. */
const blinksOf = (stances: Stance[]) =>
  stances.flatMap(({ face }, i) =>
    face.eyes < 0.5 && (stances[i - 1]?.face.eyes ?? 1) >= 0.5 ? [i / 60] : [],
  )

describe("someone who does nothing", () => {
  it("blinks now and then, for a moment", () => {
    const seen = watch("ann", 60)
    const blinks = blinksOf(seen)
    expect(blinks.length).toBeGreaterThan(12)
    expect(blinks.length).toBeLessThan(30)
    const gaps = blinks.slice(1).map((at, i) => at - blinks[i])
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(1)
    const shut = seen.filter(({ face }) => face.eyes < 0.5).length
    expect(shut / seen.length).toBeLessThan(0.06)
    expect(Math.min(...seen.map(({ face }) => face.eyes))).toBeLessThan(0.15)
  })

  it("breathes, looks round and shifts their weight, all subtly", () => {
    const seen = watch("ann", 60)
    const breath = rangeOf(seen.slice(0, 300), ({ body }) => body.lean)
    expect(breath).toBeGreaterThan(0.008)
    expect(breath).toBeLessThan(0.05)
    const look = rangeOf(seen, ({ head }) => head.turn)
    expect(look).toBeGreaterThan(0.4)
    expect(look).toBeLessThan(1.5)
    // Mostly they look ahead.
    const ahead = seen.filter(({ head }) => Math.abs(head.turn) < 0.02)
    expect(ahead.length / seen.length).toBeGreaterThan(0.5)
    const weight = rangeOf(seen, ({ body }) => body.roll)
    expect(weight).toBeGreaterThan(0.02)
    expect(weight).toBeLessThan(0.12)
  })

  it("does it all smoothly", () => {
    const seen = watch("ann", 60)
    seen.slice(1).forEach(({ head, body }, i) => {
      expect(Math.abs(head.turn - seen[i].head.turn)).toBeLessThan(0.05)
      expect(Math.abs(body.roll - seen[i].body.roll)).toBeLessThan(0.005)
      expect(Math.abs(body.lean - seen[i].body.lean)).toBeLessThan(0.005)
    })
  })

  it("has a rhythm of their own, which is the same on every screen", () => {
    expect(watch("ann", 20)).toEqual(watch("ann", 20))
    expect(blinksOf(watch("ann", 20))).not.toEqual(blinksOf(watch("bob", 20)))
  })

  it("stays as they are with reduced motion", () => {
    for (const stance of watch("ann", 20, true, true)) {
      expect(stance).toEqual(standing())
    }
  })
})

describe("someone who is busy", () => {
  it("blinks and breathes, but looks nowhere else", () => {
    const seen = watch("ann", 60, false)
    expect(blinksOf(seen).length).toBeGreaterThan(12)
    expect(rangeOf(seen, ({ head }) => head.turn)).toBe(0)
    expect(rangeOf(seen, ({ body }) => body.roll)).toBe(0)
  })

  it("looks ahead again soon, but without a jump", () => {
    const looking = watch("ann", 60).findIndex(
      ({ head }) => Math.abs(head.turn) > 0.3,
    )
    expect(looking).toBeGreaterThan(0)
    const live = createLife(rhythmOf("ann"))
    const turns = Array.from({ length: looking + 30 }, (_, i) =>
      live(standing(), i <= looking, i / 60, false),
    ).map(({ head }) => Math.abs(head.turn))
    expect(turns[looking] - turns[looking + 1]).toBeLessThan(0.15)
    expect(turns[looking + 20]).toBe(0)
  })
})
