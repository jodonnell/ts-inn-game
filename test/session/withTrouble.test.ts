import { expect, it } from "vitest"
import { withTrouble } from "@/src/session/withTrouble"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isGooseWaiting } from "@/src/sim/gooseReturns"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { at, DAY, fridayNight, HOUR } from "../sim/saturday"

const players = ["p1"]
const isOut = (state: GameState) => isGooseWaiting(state, CONFIG)

it("has the goose out there at once in a saved game of a later day", () => {
  const saved = {
    ...at(fridayNight(innWorld, { players }), 3 * DAY + 12 * HOUR),
    troubles: { random: 5, day: 3 },
  }
  const state = withTrouble("goose", { players, seed: 1, from: saved })!
  expect(isOut(state)).toBe(true)
  expect({ ...state, troubles: saved.troubles }).toEqual(saved)
})

it("starts on the first later day instead of a new game, or of a first day", () => {
  const first = createGame(innWorld, { seed: 1, players })
  for (const from of [undefined, first]) {
    const state = withTrouble("goose", { players, seed: 1, from })!
    expect(todayOf(state, CONFIG)).toBe(CONFIG.troubles.fromDay)
    expect(isOut(state)).toBe(true)
    expect(stateOf(state, innWorld)).toBe(state)
  }
})

it("goes on by itself from there, up to guests who leave the front door open", () => {
  let state = withTrouble("goose", { players, seed: 1 })!
  const door = frontDoorOf(innWorld)!.id
  for (let i = 0; !state.doors[door]; i += 1) {
    if (i > 5 * 60 * CONFIG.stepsPerSecond) throw new Error("Nobody comes")
    state = tick(innWorld, state, {})
  }
  expect(stateOf(state, innWorld)).toBe(state)
})

it("knows no other trouble", () => {
  expect(withTrouble("dragon", { players, seed: 1 })).toBeUndefined()
})
