import { describe, expect, it } from "vitest"
import { CONFIG, type Config } from "@/src/sim/config"
import { nearnessOf, stormStrengthAt, strikesOf } from "@/src/sim/storm"

/** The step of the first day it is so many hours after midnight, or later. */
const stepAt = (hour: number) =>
  Math.round(((hour * 60 - CONFIG.startMinute) * CONFIG.stepsPerDay) / 1440)

describe("the strength of the storm", () => {
  it("is full as the game starts, and for a while", () => {
    expect(stormStrengthAt(0)).toBe(1)
    expect(stormStrengthAt(stepAt(6))).toBe(1)
  })

  it("goes down evenly through the first morning, until it is over", () => {
    const hours = Array.from({ length: 25 }, (_, i) => 5.75 + i / 4)
    const strengths = hours.map((hour) => stormStrengthAt(stepAt(hour)))
    expect(strengths).toEqual(strengths.toSorted((a, b) => b - a))
    strengths.slice(1).forEach((strength, i) => {
      expect(strengths[i] - strength).toBeLessThan(0.1)
    })
    const twoHoursIn = stormStrengthAt(stepAt(7.5))
    expect(twoHoursIn).toBeGreaterThan(0.3)
    expect(twoHoursIn).toBeLessThan(0.9)
    expect(stormStrengthAt(stepAt(12))).toBe(0)
  })

  it("is none on any day after that", () => {
    for (const hour of [20, 24, 24 + 5.53, 24 + 7.5, 72 + 5.53]) {
      expect(stormStrengthAt(stepAt(hour)), `${hour}`).toBe(0)
    }
  })
})

/** The game with another storm. */
const withStorm = (change: Partial<Config["storm"]>): Config => ({
  ...CONFIG,
  storm: { ...CONFIG.storm, ...change },
})
const meanOf = (values: readonly number[]) =>
  values.reduce((sum, each) => sum + each, 0) / values.length

describe("lightning", () => {
  const { stepsPerSecond } = CONFIG
  /** Many other storms too, as one may have what is asked for by luck. */
  const storms = Array.from({ length: 40 }, (_, seed) =>
    strikesOf(
      withStorm({ seed, firstStrikes: [{ step: 100, thunderAfter: 16 }] }),
    ),
  )
  const gapsOf = (strikes: ReturnType<typeof strikesOf>) =>
    strikes
      .slice(1)
      .map(({ step }, i) => (step - strikes[i].step) / stepsPerSecond)

  it("is the same every time, and another storm has its own", () => {
    expect(strikesOf()).toEqual(strikesOf())
    expect(storms[1]).not.toEqual(storms[2])
  })

  it("strikes in whole steps, well apart and never evenly", () => {
    for (const strikes of [strikesOf(), ...storms]) {
      expect(strikes.length).toBeGreaterThan(5)
      expect(
        strikes.flatMap(Object.values).every((each) => Number.isInteger(each)),
      ).toBe(true)
      const gaps = gapsOf(strikes)
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(11)
      expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(1.3)
    }
  })

  it("is followed by its thunder, sooner the nearer it is", () => {
    const all = storms.flat()
    const delays = all.map(({ thunderAfter }) => thunderAfter / stepsPerSecond)
    expect(Math.min(...delays)).toBeGreaterThanOrEqual(0.5)
    expect(Math.min(...delays)).toBeLessThan(1)
    expect(Math.max(...delays)).toBeGreaterThan(3)
    expect(Math.max(...delays)).toBeLessThanOrEqual(4)
    const near = all.toSorted((a, b) => a.thunderAfter - b.thunderAfter)
    const nearness = near.map((strike) => nearnessOf(strike))
    expect(nearness).toEqual(nearness.toSorted((a, b) => b - a))
    expect(nearness[0]).toBeGreaterThan(0.9)
    expect(nearness.at(-1)).toBeLessThan(0.2)
    expect(Math.min(...nearness)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...nearness)).toBeLessThanOrEqual(1)
  })

  it("gets rarer and further off as the storm clears, and then ends", () => {
    const isEarly = ({ step }: { step: number }) => stormStrengthAt(step) > 0.7
    const early = storms.map((strikes) => strikes.filter(isEarly))
    const late = storms.map((strikes) => strikes.filter((at) => !isEarly(at)))
    const meanGap = (parts: typeof storms) => meanOf(parts.flatMap(gapsOf))
    expect(meanGap(late)).toBeGreaterThan(1.4 * meanGap(early))
    const meanNearness = (parts: typeof storms) =>
      meanOf(parts.flat().map((strike) => nearnessOf(strike)))
    expect(meanNearness(late)).toBeLessThan(0.7 * meanNearness(early))
    for (const strikes of storms) {
      expect(stormStrengthAt(strikes.at(-1)!.step)).toBeGreaterThan(0)
    }
  })

  it("comes soon after the opening scene, near, but not at once", () => {
    const [first] = strikesOf()
    expect(first.step / stepsPerSecond).toBeGreaterThanOrEqual(10)
    expect(first.step / stepsPerSecond).toBeLessThan(15)
    expect(nearnessOf(first)).toBeGreaterThan(0.9)
  })

  it("strikes first at moments that are set, and goes on by chance", () => {
    const first = [
      { step: 30, thunderAfter: 3 },
      { step: 90, thunderAfter: 20 },
    ]
    const strikes = strikesOf(withStorm({ firstStrikes: first }))
    expect(strikes.slice(0, 2)).toEqual(first)
    expect(strikes.length).toBeGreaterThan(5)
    expect(gapsOf(strikes)[1]).toBeGreaterThanOrEqual(11)
    expect(gapsOf(strikesOf(withStorm({ firstStrikes: [] })))[0]).toBeDefined()
  })

  it("never strikes in a game that starts after the storm", () => {
    expect(strikesOf({ ...CONFIG, startMinute: 12 * 60 })).toEqual([])
  })
})
