import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"

it("begins a game by day, with a player up and guests in, just before bees come", () => {
  let state = rehearsalOf(world, "bees", ["p1"])!
  expect(stateOf(state, world)).toBe(state)
  expect(state.players[0].inBed).toBeUndefined()
  const atHome = state.guests.filter(({ plan }) => plan === "stay")
  expect(atHome.length).toBeGreaterThan(1)
  expect(roomAt(world, state.players[0].place)).toBe(roomAt(world, world.desk))
  expect(state.bees).toBeUndefined()
  for (let i = 0; i < stepsIn(10, CONFIG); i += 1)
    state = tick(world, state, {})
  expect(state.bees).toBeDefined()
})

it("knows of no trouble that there isn't", () => {
  expect(rehearsalOf(world, "wasps", ["p1"])).toBeUndefined()
})
