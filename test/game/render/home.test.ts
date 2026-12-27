import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { createGame } from "@/src/sim/state"
import { innWorld } from "@/src/sim/rooms"

it("has the sign at the road say what it says at the inn", () => {
  const state = createGame(innWorld, { seed: 1, players: ["ann"] })
  expect(HOME_LOOK.isFull(state)).toBe(false)
  expect(HOME_LOOK.isFull({ ...state, noVacancy: true })).toBe(true)
})
