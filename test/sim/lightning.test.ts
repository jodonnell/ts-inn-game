import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { strikesWith } from "@/src/sim/lightning"
import { nearnessOf, type Strike } from "@/src/shared/sim/lightning"
import { strikesOf } from "@/src/sim/storm"

/*
 * The lightning while the power is out: see lightning.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const STORM = strikesOf()
const OUT = STORM[5].step + 2 * SECOND
const PLAY_FROM = 300
/** Every strike there is after this many seconds without power. */
const after = (seconds: number, out = OUT, storm = STORM) =>
  strikesWith(
    storm,
    {
      power: { out: out + PLAY_FROM, work: 0 },
      playFrom: PLAY_FROM,
      step: out + PLAY_FROM + seconds * SECOND,
    },
    CONFIG,
  )
const gapsOf = (strikes: readonly Strike[]) =>
  strikes.slice(1).map(({ step }, i) => (step - strikes[i].step) / SECOND)
const during = (seconds: number, out = OUT) =>
  after(seconds, out).filter(({ step }) => step >= out)

describe("the lightning", () => {
  it("is that of the storm while the power is on", () => {
    const now = { power: null, playFrom: 0, step: OUT }
    expect(strikesWith(STORM, now, CONFIG)).toBe(STORM)
  })

  it("puts the power out, comes again soon, and then every 5 to 8 seconds", () => {
    const [cut, ...others] = during(120)
    expect(cut.step).toBe(OUT)
    expect(nearnessOf(cut)).toBe(1)
    const [first, ...gaps] = gapsOf([cut, ...others])
    expect(first).toBeGreaterThan(4)
    expect(first).toBeLessThan(7)
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(5)
      expect(gap).toBeLessThanOrEqual(8)
    }
    // Uneven, and going on as long as it is out
    expect(new Set(gaps).size).toBeGreaterThan(gaps.length / 2)
    expect(gaps.length).toBeGreaterThan(120 / 8 - 2)
  })

  it("strikes near and further off, and not the same in every power cut", () => {
    const near = during(200).map((strike) => nearnessOf(strike))
    expect(Math.min(...near)).toBeLessThan(0.3)
    expect(near.filter((each) => each > 0.7).length).toBeGreaterThan(3)
    const other = gapsOf(during(60, OUT + 777))
    expect(other).not.toEqual(gapsOf(during(60)))
  })

  it("only adds to what has struck, for who looks later", () => {
    const early = after(20)
    expect(after(90).slice(0, early.length)).toEqual(early)
    const isFuture = ({ step }: Strike) => step > OUT + 20 * SECOND
    expect(early.some(isFuture)).toBe(false)
  })

  it("has none of the storm's own meanwhile, nor right before", () => {
    const own = STORM.filter(({ step }) => step < OUT)
    expect(after(100).filter(({ step }) => step < OUT)).toEqual(own)
    const soon = OUT - 0.5 * SECOND
    const all = after(1, OUT, [{ step: soon, thunderAfter: 40 }])
    expect(all.map(({ step }) => step)).toEqual([OUT])
  })

  it("is the storm's again once the power has been back for a moment", () => {
    const back = STORM[8].step - 2
    const now = { playFrom: 0, step: back + 1, power: { back } }
    expect(strikesWith(STORM, now, CONFIG)).toEqual(STORM.slice(9))
  })
})
