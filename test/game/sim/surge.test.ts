import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { burntIn, isSurging, surgeNow } from "@/src/game/sim/surge"
import { nowOf } from "@/src/game/sim/weather"
import { SURGE, bringsSurge, surgeOn } from "@/src/shared/sim/surge"
import { STEPS_PER_MINUTE } from "@/src/shared/sim/weather"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, hidden, withTown } from "./days"
import { withSteps } from "./scrubbers"

/* What a surge does at the inn and in the street, and from when on there are any. */

const noon = atTime(begun(), (24 + 12) * 60)
/** The same with one that comes in so many steps. */
const surgeIn = (state: WholeState, steps: number): WholeState => ({
  ...state,
  weather: bringsSurge(
    state.weather!,
    Math.round(nowOf(state) + steps / STEPS_PER_MINUTE),
  ),
})

describe("surges", () => {
  it("don't come before the first filter for the mask is made", () => {
    const without = after(noon, 2)
    expect(without.weather!.surges).toBeUndefined()
    const made = after(withTown(noon, { owns: ["filter"] }), 2)
    const { surges } = made.weather!
    expect(surges!.since).toBeGreaterThanOrEqual(nowOf(noon))
    // And from then on it is as it is.
    expect(after(made, 50).weather!.surges).toEqual(surges)
    const days = Array.from({ length: 12 }, (_, day) => day)
    const come = days.flatMap((day) => surgeOn(made.weather!, day) ?? [])
    expect(come.length).toBeGreaterThan(1)
    expect(Math.min(...come)).toBeGreaterThan(nowOf(noon))
    expect(stateOf(made, innWorld)).not.toBeNull()
  })

  it("begin to be drawn in the street too, once somebody is out with one", () => {
    const out = goOut(noon, withTown(noon, { owns: ["filter"] }).town!)
    expect(after(out, 2).weather!.surges).toBeDefined()
  })

  it("have the generator burn twice as much for as long as they last", () => {
    const burnt = (state: WholeState) => {
      const [one, two] = [after(state, 5), after(state, 10)]
      return one.town!.tank - two.town!.tank
    }
    const usual = burnt(noon)
    expect(usual).toBeGreaterThan(0)
    expect(burnt(surgeIn(noon, SURGE.warns / 2))).toBe(usual)
    expect(burnt(surgeIn(noon, -SURGE.lasts / 2))).toBe(2 * usual)
    expect(burnt(surgeIn(noon, -SURGE.lasts - 20))).toBe(usual)
  })

  it("have it burn no more than ever once the scrubber is sealed", () => {
    const burnt = (state: WholeState) =>
      state.town!.tank - after(state, 5).town!.tank
    const surging = surgeIn(noon, -SURGE.lasts / 2)
    expect(burnt(withSteps(surging, 2))).toBe(2 * burnt(noon))
    expect(burnt(withSteps(surging, 3))).toBe(burnt(noon))
    // Many steps at once, as while everybody sleeps, come to the same.
    const over = surgeIn(noon, -SURGE.lasts)
    expect(burntIn(withSteps(over, 2), 1000)).toBe(1000 + SURGE.lasts)
    expect(burntIn(withSteps(over, 3), 1000)).toBe(1000)
  })

  it("are one for who is out and who is at the inn", () => {
    const two = atTime(begun(["ann", "ben"]), (24 + 12) * 60)
    const state = surgeIn(two, -20)
    const out = after(hidden(goOut(state, state.town!, false, ["ben"])), 3)
    expect(isSurging(out)).toBe(true)
    expect(surgeNow(out)).toEqual(surgeNow({ ...state, step: out.step }))
  })
})
