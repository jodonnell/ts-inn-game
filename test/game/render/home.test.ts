import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { createGame } from "@/src/sim/state"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"

it("has the sign at the road say what it says at the inn", () => {
  const state = createGame(innWorld, { seed: 1, players: ["ann"] })
  expect(HOME_LOOK.isFull(state)).toBe(false)
  expect(HOME_LOOK.isFull({ ...state, noVacancy: true })).toBe(true)
})

it("is dark out there while its power is out, whatever put it out", () => {
  const state = createGame(innWorld, { seed: 1, players: ["ann"] })
  expect(HOME_LOOK.isDark(state)).toBe(false)
  const byLightning = cutPower(state)
  expect(HOME_LOOK.isDark(byLightning)).toBe(true)
  expect(HOME_LOOK.isDark(cutPower(state, true))).toBe(true)
  const isDry = { out: state.step, work: 0, noFuel: true } as const
  expect(HOME_LOOK.isDark({ ...state, power: isDry })).toBe(true)
  expect(HOME_LOOK.isDark({ ...state, power: { back: 1 } })).toBe(false)
})
