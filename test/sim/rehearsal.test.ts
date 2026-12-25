import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { isInProtest } from "@/src/sim/fedUp"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { minutesOf } from "./saturday"

it("begins a game on the morning of a day on which nobody goes out", () => {
  let state = rehearsalOf(world, "storm-in", ["p1"])!
  expect(stateOf(state, world)).toBe(state)
  const { rain, stormIn } = state.troubles
  expect(stormIn!.due.length).toBeGreaterThan(0)
  expect(minutesOf(state)).toBeGreaterThan(rain!.from)
  expect(minutesOf(state)).toBeLessThan(stormIn!.due[0])
  const residents = state.guests.length
  expect(residents).toBeGreaterThan(1)
  // Nobody sees to anybody.
  let most = 0
  while (!state.guests.some(isInProtest)) {
    state = tick(world, state, {})
    most = Math.max(most, state.guests.length)
    expect(minutesOf(state)).toBeLessThan(rain!.until)
  }
  expect(most).toBeGreaterThan(residents)
  expect(stateOf(state, world)).toBe(state)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "goose", ["p1"])).toBeUndefined()
})
