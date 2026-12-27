import { describe, expect, it } from "vitest"
import { CONFIG, type Config } from "@/src/sim/config"
import { nearnessOf } from "@/src/shared/sim/lightning"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"

/** The step of the first day it is so many hours after midnight, or later. */
const stepAt = (hour: number) =>
  Math.round(((hour * 60 - CONFIG.startMinute) * CONFIG.stepsPerDay) / 1440)

const MIDNIGHT = 24
/** When it is light again, on the second day. */
const NEXT_DAWN = MIDNIGHT + CONFIG.nightEnd / 60

describe("the strength of the storm", () => {
  it("is full through the whole first day", () => {
    for (let step = 0; step <= stepAt(MIDNIGHT); step += 1) {
      if (stormStrengthAt(step) !== 1) expect.fail(`weaker at step ${step}`)
    }
  })

  it("goes down evenly in the night after it, and is over by dawn", () => {
    const quarters = (NEXT_DAWN - MIDNIGHT) * 4
    const strengths = Array.from({ length: quarters + 1 }, (_, i) =>
      stormStrengthAt(stepAt(MIDNIGHT + i / 4)),
    )
    expect(strengths).toEqual(strengths.toSorted((a, b) => b - a))
    strengths.slice(1).forEach((strength, i) => {
      expect(strengths[i] - strength).toBeLessThan(0.1)
    })
    expect(strengths.at(-1)).toBe(0)
  })

  it("is none on any day after that, but for the weather of its own", () => {
    const alone = { ...CONFIG, weather: [] }
    for (const hour of [5.53, 7.5, 12, 20, 48 + 5.53]) {
      const step = stepAt(MIDNIGHT + hour)
      expect(stormStrengthAt(step, alone), `${hour}`).toBe(0)
    }
  })
})

/** The game with another storm, and no rain after it: see weather.test.ts for that. */
const withStorm = (change: Partial<Config["storm"]>): Config => ({
  ...{ ...CONFIG, weather: [] },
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
    const between = (least: number, most: number) =>
      storms.map((strikes) =>
        strikes.filter(({ step }) => {
          const strength = stormStrengthAt(step)
          return strength >= least && strength <= most
        }),
      )
    const early = between(1, 1)
    const late = between(0, 0.5)
    const meanGap = (parts: typeof storms) => meanOf(parts.flatMap(gapsOf))
    expect(meanGap(late)).toBeGreaterThan(1.4 * meanGap(early))
    const meanNearness = (parts: typeof storms) =>
      meanOf(parts.flat().map((strike) => nearnessOf(strike)))
    expect(meanNearness(late)).toBeLessThan(0.9 * meanNearness(early))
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

  it("goes on all day, with near strikes in every part of it", () => {
    const strikes = strikesOf()
    const near = strikes.filter((strike) => nearnessOf(strike) > 0.7)
    for (let hour = 6; hour < MIDNIGHT; hour += 3) {
      const isThen = ({ step }: { step: number }) =>
        step >= stepAt(hour) && step < stepAt(hour + 3)
      expect(strikes.filter(isThen).length, `${hour}`).toBeGreaterThan(2)
      expect(near.filter(isThen).length, `near, ${hour}`).toBeGreaterThan(0)
    }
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
    const startMinute = CONFIG.storm.over
    expect(strikesOf({ ...withStorm({}), startMinute })).toEqual([])
  })
})
