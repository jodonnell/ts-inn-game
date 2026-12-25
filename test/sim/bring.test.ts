import { expect, it } from "vitest"
import { bringerOf } from "@/src/sim/bring"
import { stateOf } from "@/src/sim/check"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

it("brings a key on a wrong hook to any game, also a new one", () => {
  const bring = bringerOf("wrongHook")!
  for (const scene of [true, false]) {
    const game = createGame(world, { seed: 1, players: ["ann"], scene })
    const state = bring(world, game)
    expect(state.wrongHook).not.toBeNull()
    expect(stateOf(state, world)).toBe(state)
  }
})

it("knows of nothing by any other name", () => {
  for (const name of ["", "goose", "toString", null])
    expect(bringerOf(name)).toBeUndefined()
})
