import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { tryOutOf } from "@/src/sim/tryOut"

describe("a game to try out an event of later days", () => {
  it("is none for a name that there isn't", () => {
    for (const name of ["", "toString", "mouse"])
      expect(tryOutOf(world, name, { seed: 1, players: ["ann"] })).toBeNull()
  })

  it("begins on the evening before a mouse comes for rubbish, for one or two", () => {
    for (const players of [["ann"], ["ann", "bob"]]) {
      const start = tryOutOf(world, "mouse-rubbish", { seed: 1, players })!
      expect(start.players.map(({ id }) => id)).toEqual(players)
      expect(stateOf(start, world)).toBe(start)
      // As soon as it begins, somebody hears it.
      const lines = new Set<string>()
      let state: GameState = start
      for (let i = 0; i < stepsIn(20, CONFIG); i += 1) {
        state = tick(world, state, {})
        for (const { says } of state.guests) if (says) lines.add(says.line)
      }
      expect([...lines]).toContain("binRustles")
      expect(stateOf(state, world)).toBe(state)
      while (!Object.values(state.mice).includes("nesting")) {
        if (state.step > start.step + CONFIG.stepsPerDay)
          throw new Error("It never comes")
        state = tick(world, state, {})
      }
    }
  })
})
