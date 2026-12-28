import { describe, expect, it } from "vitest"
import { AIR, airOf, airIs, stepAir } from "@/src/game/sim/air"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { TANK } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { FEELS } from "@/src/sim/badAir"
import {
  after,
  atTime,
  begun,
  lodgerIn,
  until,
  withIll,
  withTown,
} from "./days"

/* The air at the inn, which is good for as long as the scrubber has power. */

const HALF_A_DAY = CONFIG.stepsPerDay / 2
/** At noon of the next day, with or without anything in the tank. */
const inn = (tank: number): WholeState =>
  atTime(withTown(begun(), { tank }), (24 + 12) * 60)
const lit = inn(TANK.can)
const dark = after(inn(0), 1)

describe("the air", () => {
  it("is good while there is power, and nothing is kept of it", () => {
    expect(airOf(lit)).toBe(AIR.holds)
    expect(airIs(lit)).toBe("good")
    expect(after(lit, 5).town).not.toHaveProperty("air")
  })

  it("goes from good to nothing in half a day without power", () => {
    const later = stepAir(dark, CONFIG, HALF_A_DAY / 2)
    expect(airOf(later)).toBeGreaterThan(0)
    expect(airIs(later)).toBe("bad")
    expect(airOf(stepAir(later, CONFIG, HALF_A_DAY / 2))).toBe(0)
    expect(airIs(stepAir(dark, CONFIG, HALF_A_DAY))).toBe("none")
  })

  it("gets worse step by step at the inn", () => {
    expect(airOf(after(dark, 10))).toBe(airOf(dark) - 10)
  })

  it("isn't bad at once", () => {
    expect(airIs(after(dark, 10))).toBe("good")
  })

  it("is good again in a quarter of a day with power, and no better than that", () => {
    const bad = withTown(lit, { air: 0 })
    expect(airOf(stepAir(bad, CONFIG, HALF_A_DAY / 2 - 1))).toBeLessThan(
      AIR.holds,
    )
    const good = stepAir(bad, CONFIG, HALF_A_DAY / 2)
    expect(airOf(good)).toBe(AIR.holds)
    expect(good.town).not.toHaveProperty("air")
  })

  it("stays good all through the first morning's day", () => {
    const first = firstMorning(innWorld, { seed: 1, players: ["ann"] })
    const out = after(withTown(first, { tank: 0 }), 50)
    expect(airOf(out)).toBe(AIR.holds)
  })

  it("comes from a friend's window only as it can be", () => {
    expect(stateOf(after(dark, 10), innWorld)).not.toBeNull()
    for (const air of [-1, 0.5, AIR.holds])
      expect(stateOf(withTown(lit, { air }), innWorld)).toBeNull()
  })
})

describe("the guests", () => {
  const { teller: _, ...town } = dark.town!
  void _
  const free = { ...dark, town }
  const withAir = (air: number) => after(withTown(free, { air }), 2)
  const those = (state: WholeState) =>
    state.guests.filter(({ room, plan }) => room !== null && plan !== "out")

  it("feel it before it is dangerous, more so the worse it gets", () => {
    const few = AIR.badBelow / 3
    const [fine, thin, bad, worst] = [
      AIR.badBelow + 10,
      AIR.badBelow - 10,
      ...[2 * few - 10, few - 10],
    ].map(withAir)
    const isAny = (state: WholeState, is: "dizzy" | "badAir") =>
      those(state).some((guest) => guest[is])
    expect(those(fine).length).toBeGreaterThan(0)
    expect(isAny(fine, "dizzy")).toBe(false)
    expect(isAny(thin, "dizzy")).toBe(true)
    expect(isAny(thin, "badAir")).toBe(false)
    expect(isAny(bad, "badAir")).toBe(true)
    const leaving = (state: WholeState) =>
      Math.max(...those(state).map(({ checksOut }) => checksOut))
    expect(leaving(worst)).toBeLessThan(leaving(bad))
  })

  it("feel it too who have something to tell, or lie in bed ill", () => {
    const { teller } = dark.town!
    const who = lodgerIn(dark)
    const ill = withIll(dark, who)
    const isDizzy = (state: WholeState, who: string) =>
      state.guests.find(({ id }) => id === who)!.dizzy === true
    const bad = after(withTown(ill, { air: 10 }), 2)
    const good = after({ ...bad, town: lit.town, power: null }, 1)
    for (const id of [teller!, who]) {
      expect(isDizzy(bad, id)).toBe(true)
      expect(isDizzy(good, id)).toBe(false)
    }
  })

  it("are heard too if they have something to tell, and stop again", () => {
    const { teller } = dark.town!
    const bad = withTown(dark, { air: AIR.badBelow - 10 })
    const alone = {
      ...bad,
      guests: bad.guests.filter(({ id }) => id === teller),
    }
    const says = (state: WholeState) => state.guests[0].says?.line
    const speaks = until(alone, (state) => says(state) !== undefined)
    expect(FEELS).toContain(says(speaks))
    expect(
      until(speaks, (state) => says(state) === undefined).guests[0].id,
    ).toBe(teller)
  })

  it("are told of it for each step only", () => {
    expect(withAir(1000)).not.toHaveProperty("badAir")
    expect(stateOf(withAir(1000), innWorld)).not.toBeNull()
  })
})
