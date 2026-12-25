import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { hallwayOf } from "@/src/sim/washer"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"

it("begins a game in the hallway, just before the washer walks off", () => {
  let state = rehearsalOf(world, "washer", ["p1", "p2"])!
  expect(stateOf(state, world)).toBe(state)
  expect(state.walker).toBeUndefined()
  for (const { place } of state.players)
    expect(roomAt(world, place)).toBe(hallwayOf(world))
  let steps = 0
  while (!state.walker) {
    state = tick(world, state, {})
    steps += 1
    expect(steps).toBeLessThan(200)
  }
  expect(state.guests.length).toBeGreaterThan(1)
  expect(stateOf(state, world)).toBe(state)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "goose", ["p1"])).toBeUndefined()
})
