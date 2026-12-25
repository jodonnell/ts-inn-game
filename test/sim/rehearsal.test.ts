import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isPuddle } from "@/src/sim/mud"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { weatherIn } from "@/src/sim/weather"

it("begins a game on a rainy later day, just before the roof leaks", () => {
  let state = rehearsalOf(world, "roof-leaks", ["p1", "p2"])!
  expect(stateOf(state, world)).toBe(state)
  expect(state.players.map(({ id }) => id)).toEqual(["p1", "p2"])
  const day = dayOf(timeOf(state, CONFIG), CONFIG)
  expect(day).toBeGreaterThanOrEqual(CONFIG.troubles.fromDay)
  expect(weatherIn(state, CONFIG)(state.step)).toBeGreaterThan(0)
  // Somebody is there to mind it.
  expect(state.guests.some(({ room }) => room !== null)).toBe(true)
  expect(state.leaks).toEqual({})
  for (let i = 0; i < stepsIn(10, CONFIG); i += 1)
    state = tick(world, state, {})
  expect(Object.keys(state.leaks).length).toBeGreaterThan(CONFIG.leaks.buckets)
  expect(stateOf(state, world)).toBe(state)
})

it("comes to an end by itself, also if nobody sees to anything", () => {
  let state = rehearsalOf(world, "roof-leaks", ["p1"])!
  const { rain, day } = state.troubles
  while (dayOf(timeOf(state, CONFIG), CONFIG) === day) {
    state = tick(world, state, {})
    if (state.step % 200 === 0) expect(stateOf(state, world)).toBe(state)
    if (timeOf(state, CONFIG) > rain!.until) expect(state.leaks).toEqual({})
  }
  expect(state.buckets).toEqual({})
  // What it did to beds and floors is left to clean up.
  expect(state.mud.some(isPuddle)).toBe(true)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "flying-saucer", ["p1"])).toBeUndefined()
})
