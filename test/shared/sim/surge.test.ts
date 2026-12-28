import { describe, expect, it } from "vitest"
import {
  MINUTES_PER_DAY,
  STEPS_PER_DAY,
  STEPS_PER_SECOND,
} from "@/src/shared/sim/pace"
import { bringsSurge, SURGE, surgeAt, surgeOn } from "@/src/shared/sim/surge"
import { isWeather, type Weather } from "@/src/shared/sim/weather"

/* The surges, which are the same for all as the weather is. */

const MINUTE = STEPS_PER_DAY / MINUTES_PER_DAY
const inMinutes = (steps: number) => steps / MINUTE
const SEEDS = Array.from({ length: 30 }, (_, seed) => seed * 7919)
const DAYS = Array.from({ length: 60 }, (_, day) => day)
const surging = (seed: number, since = 0): Weather => ({
  ...{ seed, surges: { since } },
})
const all = SEEDS.flatMap((seed) =>
  DAYS.flatMap((day) => {
    const at = surgeOn(surging(seed), day)
    return at === null ? [] : [{ seed, day, at }]
  }),
)

describe("a surge", () => {
  it("comes on one day in three, at most once", () => {
    expect(all).toHaveLength((SEEDS.length * DAYS.length) / 3)
  })

  it("isn't known by the day", () => {
    const gaps = all.flatMap(({ seed, day }, i) => {
      const last = all[i - 1]
      return last?.seed === seed ? [day - last.day] : []
    })
    expect(new Set(gaps).size).toBeGreaterThan(3)
  })

  it("is all between ten in the morning and ten in the evening", () => {
    for (const { day, at } of all) {
      const minute = at - day * MINUTES_PER_DAY
      expect(minute - inMinutes(SURGE.warns)).toBeGreaterThanOrEqual(10 * 60)
      expect(minute + inMinutes(SURGE.lasts)).toBeLessThanOrEqual(22 * 60)
    }
  })

  it("is told of half a minute before, and lasts for forty seconds", () => {
    const [{ seed, at }] = all
    const isAt = (seconds: number) =>
      surgeAt(surging(seed), at + inMinutes(seconds * STEPS_PER_SECOND)).is
    expect([-31, -29, -1, 1, 39, 41].map(isAt)).toEqual([
      ...["none", "warns", "warns", "on", "on", "none"],
    ])
  })

  it("comes to nobody who hasn't got that far, nor half of one", () => {
    const [{ seed, day, at }] = all
    expect(surgeAt({ seed }, at).is).toBe("none")
    expect(surgeAt(undefined, at).is).toBe("none")
    expect(surgeOn(surging(seed, at - 1), day)).toBeNull()
    expect(surgeAt(surging(seed, at - 1), at + 1).is).toBe("none")
    expect(surgeOn(surging(seed, day * MINUTES_PER_DAY), day)).toBe(at)
  })

  it("can be brought, to try it out", () => {
    const at = 3 * MINUTES_PER_DAY + 11 * 60
    const weather = bringsSurge({ seed: 5 }, at)
    expect(surgeAt(weather, at - 1).is).toBe("warns")
    expect(surgeAt(weather, at + 1).is).toBe("on")
  })

  it("comes from a friend's window only as it can be", () => {
    expect(isWeather(surging(5, 100))).toBe(true)
    expect(isWeather(bringsSurge({ seed: 5 }, 700))).toBe(true)
    for (const surges of [{}, { since: -1 }, { since: 0, brought: "now" }])
      expect(isWeather({ seed: 5, surges })).toBe(false)
  })
})
