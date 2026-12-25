import { expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { strayOf } from "@/src/sim/sleepwalking"
import { tick } from "@/src/sim/tick"
import { LONGEST } from "./sleepwalkNight"

it("begins a game in the night, in bed, just before somebody walks in their sleep", () => {
  let state = rehearsalOf(world, "sleepwalker", ["p1"])!
  expect(isNight(state)).toBe(true)
  expect(strayOf(state)).toBeUndefined()
  let steps = 0
  while (!strayOf(state)) {
    state = tick(world, state, {})
    steps += 1
    expect(steps).toBeLessThan(LONGEST / 4)
  }
  expect(isNight(state)).toBe(false)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "goose", ["p1"])).toBeUndefined()
})
