import { expect, it } from "vitest"
import { HOME_LOOK } from "@/src/game/render/home"
import { createGame } from "@/src/sim/state"
import { cutPower } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { goOut } from "@/src/game/sim/leaving"
import { STORE_TRIALS } from "@/src/game/sim/tryStores"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { FEVER } from "@/src/game/sim/events/numbers"
import type { Fever } from "@/src/game/sim/events/state"
import { begun, withTown } from "../sim/days"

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

it("has the wing stand there dark until there is light in it, where it is won back", () => {
  const options = { seed: 5, players: ["ann"] }
  const looks = (state: Parameters<typeof HOME_LOOK.isBuilt>[1]) => [
    HOME_LOOK.isBuilt("eastWing", state),
    HOME_LOOK.isLit("eastWing", state),
  ]
  expect(looks(begun(["ann"], 5, false))).toEqual([true, false])
  const cleared = {
    ...WING_TRIALS["town-wing"](innWorld, options),
    ...({ wings: { "east-wing": { isOpen: true } } } as const),
  }
  expect(looks(cleared)).toEqual([true, false])
  const lit = WING_TRIALS["town-wing-open"](innWorld, options)
  expect(looks(lit)).toEqual([true, true])
  expect(HOME_LOOK.isLit("kitchen", lit)).toBe(true)
  // Where one is bought there are firs until then.
  expect(HOME_LOOK.isBuilt("eastWing", createGame(innWorld, options))).toBe(
    false,
  )
})

it("has a van out there while somebody who is ill is fetched, until it has gone", () => {
  const withFever = (fever?: Partial<Fever>) =>
    HOME_LOOK.fetches(
      withTown(begun(), {
        events: fever && {
          fever: {
            ...{ who: "guest-1", since: 1, until: 1 },
            does: "lies",
            ...fever,
          },
        },
      }),
      0,
    )
  expect(withFever()).toBeNull()
  expect(withFever({ does: "lies" })).toBeNull()
  expect(withFever({ does: "leaves" })).toBe(0)
  const { step } = begun()
  const goneAt = step - FEVER.drives / 2
  expect(withFever({ does: "leaves", goneAt })).toBe(0.5)
})

it("shows by the front door how full the rain barrel is, once that is built", () => {
  const options = { seed: 5, players: ["ann"] }
  const before = STORE_TRIALS["town-barrel"](innWorld, options)
  expect(HOME_LOOK.barrel(before)).toBeNull()
  const full = STORE_TRIALS["town-barrel-full"](innWorld, options)
  expect(HOME_LOOK.barrel(full)).toBe(1)
  expect(HOME_LOOK.barrel(goOut(full, full.town!))).toBe(1)
})
