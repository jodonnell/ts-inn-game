import { describe, expect, it } from "vitest"
import { SWING_SECONDS } from "@/src/render/swinging"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
  sharpnessOf,
} from "../shared/ui/listening"

/*
 * A door of old, heavy wood that is unlatched as it opens and latches shut, as
 * scripts/make-door.mjs makes it.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
/** The part of a sound between these seconds. */
const partOf = (samples: readonly number[], from: number, to?: number) =>
  samples.slice(from * RATE, to && to * RATE)

const unlatch = listenTo("unlatch")
const latch = listenTo("latch")

describe.each([
  { name: "opens", samples: unlatch },
  { name: "shuts", samples: latch },
])("a door that $name", ({ samples }) => {
  it("is soft, never clipped, and silent at both ends", () => {
    for (const each of [samples[0], ...samples.slice(-RATE / 100)]) {
      expect(Math.abs(each)).toBeLessThan(0.005)
    }
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.8)
  })

  it("knocks like wood, with no beep in it", () => {
    expect(beepOf(samples)).toBeLessThan(0.35)
    expect(heightOf(samples)).toBeGreaterThan(100)
    expect(heightOf(samples)).toBeLessThan(900)
    expect(sharpnessOf(samples)).toBeLessThan(
      sharpnessOf(listenTo("thunderclap")),
    )
  })
})

describe("a door", () => {
  it("clacks at once as it opens, and then swings almost silently", () => {
    const clack = peakOf(partOf(unlatch, 0, 0.05))
    expect(clack).toBe(peakOf(unlatch))
    // The rest is there, but nothing in it buzzes or creaks on.
    const swinging = peakOf(partOf(unlatch, 0.15))
    expect(swinging).toBeGreaterThan(clack / 100)
    expect(swinging).toBeLessThan(clack / 5)
    expect(unlatch.length / RATE).toBeLessThan(SWING_SECONDS + 0.2)
  })

  it("latches shut as it ends its swing", () => {
    const peak = peakOf(latch)
    const loudestAt = latch.findIndex((each) => Math.abs(each) === peak) / RATE
    expect(loudestAt).toBeGreaterThan(SWING_SECONDS - 0.1)
    expect(loudestAt).toBeLessThan(SWING_SECONDS + 0.05)
    expect(latch.length / RATE).toBeLessThan(0.9)
  })

  it("shuts lower and heavier than it opens", () => {
    expect(heightOf(latch)).toBeLessThan(0.8 * heightOf(unlatch))
    expect(Math.max(...loudnessOf(latch))).toBeGreaterThan(
      Math.max(...loudnessOf(unlatch)),
    )
  })
})
