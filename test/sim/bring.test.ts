import { expect, it } from "vitest"
import { bringerOf } from "@/src/sim/bring"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { until } from "./saturday"

it("brings a guest who won't leave to any game, also a new one, at once", () => {
  const bring = bringerOf("wontLeave")!
  for (const scene of [true, false]) {
    const game = createGame(world, { seed: 1, players: ["ann"], scene })
    const state = bring(world, game)
    expect(stateOf(state, world)).toBe(state)
    const isThere = ({ guests }: GameState) =>
      guests.some(({ wontLeave }) => wontLeave === "holdsOut")
    const from = state.playFrom ?? state.step
    const states = until(world, { ...state, playFrom: from }, isThere)
    expect(states.length).toBeLessThan(30 * CONFIG.stepsPerSecond)
    expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  }
})

it("knows of nothing by any other name", () => {
  for (const name of ["", "goose", "toString", null])
    expect(bringerOf(name)).toBeUndefined()
})
