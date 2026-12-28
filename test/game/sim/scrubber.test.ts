import { describe, expect, it } from "vitest"
import {
  airIs,
  airOf,
  isOnBattery,
  isScrubbing,
  stepAir,
} from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { FILTER } from "@/src/game/sim/events/numbers"
import { TANK } from "@/src/game/sim/generator"
import { goOut } from "@/src/game/sim/leaving"
import { meanwhileIn } from "@/src/game/sim/meanwhile"
import type { WholeState } from "@/src/game/sim/state"
import { BATTERY, batteryOf } from "@/src/game/sim/scrubber"
import { paceOf, QUARTERS, quartersLeft } from "@/src/game/sim/scrubberPace"
import { nowOf } from "@/src/game/sim/weather"
import { bringsSurge } from "@/src/shared/sim/surge"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, withTown } from "./days"
import { withSteps } from "./scrubbers"

/* What each step does that the scrubber is made better by. How it is built is in projects.test.ts. */

const HOUR = CONFIG.stepsPerDay / 24
/** At noon of the next day, with or without anything in the tank. */
const inn = (tank: number, players = ["ann"]): WholeState =>
  atTime(withTown(begun(players), { tank }), (24 + 12) * 60)
const lit = inn(TANK.can)
const dark = after(inn(0), 1)
/** The same with so many steps done before that. */
const darkWith = (many: number) => after(withSteps(inn(0), many), 1)

/** For how many hours the air is still good from now on, if nobody does anything. */
const goodFor = (state: WholeState): number => {
  let [now, hours] = [state, 0]
  while (airIs(now) === "good" && hours < 48) {
    now = { ...stepAir(now, CONFIG, HOUR), step: now.step + HOUR }
    hours += 1
  }
  return hours
}

describe("a bigger filter", () => {
  it("has the air stay good for twice as long without power", () => {
    expect(goodFor(darkWith(1))).toBe(2 * goodFor(darkWith(0)))
  })

  it("has as much more to clear as it holds, up to that and no further", () => {
    const [small, big] = [0, 1].map((many) => airOf(withSteps(lit, many)))
    expect(big).toBeGreaterThan(small)
    const bad = withSteps(withTown(lit, { air: small }), 1)
    expect(airOf(after(bad, 5))).toBeGreaterThan(small)
    const good = stepAir(bad, CONFIG, big)
    expect(airOf(good)).toBe(big)
    expect(good.town).not.toHaveProperty("air")
  })

  it("does nothing for air that is bad already before it has power", () => {
    const bad = withTown(dark, { air: 100 })
    expect(airOf(withSteps(bad, 1))).toBe(airOf(bad))
  })

  it("comes from a friend's window only with as much air as it holds", () => {
    const small = airOf(withSteps(lit, 0))
    const isRight = (many: number, air: number) =>
      stateOf(withSteps(withTown(lit, { air }), many), innWorld) !== null
    expect(isRight(1, small)).toBe(true)
    expect(isRight(0, small)).toBe(false)
    expect(isRight(1, airOf(withSteps(lit, 1)))).toBe(false)
  })

  it("coughs for twice as long before it stands still, and is told to only then", () => {
    const full = (many: number, since: number) =>
      after(
        withSteps(
          withTown(lit, {
            events: { filter: { since: lit.step - since, work: 0 } },
          }),
          many,
        ),
        1,
      )
    const runs = full(1, FILTER.grace + 5)
    expect(isScrubbing(full(0, FILTER.grace + 5))).toBe(false)
    expect(isScrubbing(runs)).toBe(true)
    expect(runs.town!.events!.note?.id).not.toBe("filterStands")
    const stands = full(1, 2 * FILTER.grace)
    expect(isScrubbing(stands)).toBe(false)
    expect(stands.town!.events!.note!.id).toBe("filterStands")
  })
})

describe("a battery", () => {
  it("runs the scrubber for some hours once the power is out, and then it stands still", () => {
    expect(isScrubbing(darkWith(1))).toBe(false)
    const runs = darkWith(2)
    expect(isScrubbing(runs)).toBe(true)
    expect(isOnBattery(runs)).toBe(true)
    expect(airOf(after(runs, 20))).toBe(airOf(runs))
    expect(batteryOf(after(runs, 20))).toBe(batteryOf(runs) - 20)
    const empty = withTown(runs, { battery: 0 })
    expect(isScrubbing(empty)).toBe(false)
    expect(isOnBattery(empty)).toBe(false)
    expect(airOf(after(empty, 20))).toBe(airOf(empty) - 20)
    const more = goodFor(runs) - goodFor(darkWith(1))
    expect(more).toBe(BATTERY.runs / HOUR)
    expect(more).toBeGreaterThanOrEqual(3)
  })

  it("comes to the same however many steps go by at once", () => {
    const few = withTown(darkWith(2), { battery: 30, air: 5000 })
    let one = few
    for (let i = 0; i < 50; i += 1) one = stepAir(one, CONFIG)
    const { air, battery } = stepAir(few, CONFIG, 50).town!
    expect({ air, battery }).toEqual({
      air: one.town!.air,
      battery: one.town!.battery,
    })
    expect(battery).toBe(0)
  })

  it("is charged by the generator, faster than it runs down, and then nothing is kept of it", () => {
    const low = withSteps(withTown(lit, { battery: 100 }), 2)
    expect(isOnBattery(low)).toBe(false)
    expect(batteryOf(after(low, 10))).toBeGreaterThan(batteryOf(low) + 10)
    const full = stepAir(low, CONFIG, BATTERY.runs)
    expect(batteryOf(full)).toBe(BATTERY.runs)
    expect(full.town).not.toHaveProperty("battery")
    expect(after(withSteps(lit, 2), 5).town).not.toHaveProperty("battery")
  })

  it("doesn't help while the filter is choked, and isn't used up by that", () => {
    const events = { filter: { since: 0, work: 0 } }
    const choked = withTown(darkWith(2), { events })
    expect(isScrubbing(choked)).toBe(false)
    expect(isOnBattery(choked)).toBe(false)
    expect(batteryOf(after(choked, 10))).toBe(batteryOf(choked))
  })

  it("comes from a friend's window only where there is one, and no fuller than it gets", () => {
    const isRight = (many: number, battery: number) =>
      stateOf(withSteps(withTown(lit, { battery }), many), innWorld) !== null
    expect(isRight(2, 5)).toBe(true)
    expect(isRight(3, 0)).toBe(true)
    expect(isRight(1, 5)).toBe(false)
    for (const wrong of [-1, 0.5, BATTERY.runs])
      expect(isRight(2, wrong)).toBe(false)
  })

  it("is told of to who comes home to a dark inn, for as long as it runs", () => {
    const two = ["ann", "ben"]
    const told = (many: number, tank: number, battery?: number) => {
      const state = withSteps(
        withTown(inn(tank, two), battery === undefined ? {} : { battery }),
        many,
      )
      const now = after(state, 1)
      const { before } = goOut(now, now.town!, false, ["ben"]).town!
      return meanwhileIn(now, before!.ben, CONFIG)
    }
    expect(told(2, 0).battery).toBe(BATTERY.runs / HOUR)
    expect(told(2, 0, HOUR + 5).battery).toBe(2)
    expect(told(2, 0, 0)).not.toHaveProperty("battery")
    expect(told(1, 0)).not.toHaveProperty("battery")
    expect(told(2, TANK.can)).not.toHaveProperty("battery")
  })
})

describe("how fast it runs", () => {
  /** The battery with this many of its quarters begun. */
  const withQuarters = (many: number) =>
    withTown(darkWith(2), {
      battery: (many * BATTERY.runs) / QUARTERS - 1,
    })

  it("goes by what its battery has left, quarter by quarter, down to a standstill", () => {
    const all = [1, 2, 3, 4].map(withQuarters)
    expect(all.map(quartersLeft)).toEqual([1, 2, 3, 4])
    const paces = [
      withTown(darkWith(2), { battery: 0 }),
      ...all,
      withSteps(lit, 2),
    ].map(paceOf)
    expect(paces[0]).toBe(0)
    expect(paces.toSorted((one, other) => one - other)).toEqual(paces)
    expect(new Set(paces).size).toBe(paces.length)
    expect(quartersLeft(darkWith(1))).toBe(0)
  })

  it("is hard at it in a surge, until it is sealed", () => {
    const surging = (many: number) => {
      const state = withSteps(lit, many)
      const at = Math.floor(nowOf(state)) - 1
      return { ...state, weather: bringsSurge(state.weather!, at) }
    }
    const usual = paceOf(lit)
    expect(paceOf(surging(0))).toBeGreaterThan(usual)
    expect(paceOf(surging(2))).toBeGreaterThan(usual)
    expect(paceOf(surging(3))).toBe(usual)
    // Without power there is nothing to strain.
    const off = { ...surging(1), power: darkWith(1).power }
    expect(paceOf(off)).toBe(0)
  })
})
