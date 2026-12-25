import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

it("begins a game by day, just before a toilet erupts", () => {
  let state = rehearsalOf(world, "geyser", ["p1", "p2"])!
  expect(stateOf(state, world)).toBe(state)
  expect(state.players.map(({ inBed }) => inBed)).toEqual([
    undefined,
    undefined,
  ])
  expect(state.geyser).toBeUndefined()
  for (let i = 0; i < stepsIn(10, CONFIG) && !state.geyser; i += 1)
    state = tick(world, state, {})
  expect(state.geyser).toBeDefined()
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "volcano", ["p1"])).toBeUndefined()
})
