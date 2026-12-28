import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { createGame } from "@/src/sim/state"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { begun } from "../sim/days"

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
  const isDry = { out: state.step, work: 0, noFuel: true } as const
  expect(HOME_LOOK.isDark({ ...state, power: isDry })).toBe(true)
  expect(HOME_LOOK.isDark({ ...state, power: { back: 1 } })).toBe(false)
})

it("has the kitchen stand there while it is still being built, as its passage does", () => {
  const { town: _, ...inn } = begun(["ann"], 5, false)
  void _
  expect(HOME_LOOK.isBuilt("passage", inn)).toBe(true)
  expect(HOME_LOOK.isBuilt("kitchen", inn)).toBe(true)
  const state = createGame(innWorld, { seed: 1, players: ["ann"] })
  expect(HOME_LOOK.isBuilt("kitchen", state)).toBe(false)
})
