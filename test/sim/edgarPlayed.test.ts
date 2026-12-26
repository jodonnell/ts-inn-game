import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

/** A game that begins shortly before his event, with him there already. */
const begun = (players: readonly string[]) =>
  laterDay(world, { seed: 1, players, event: "edgar" })

/** Longer than it takes the phone to ring, and him to walk to it. */
const LONGEST = 3000

it("begins a game with the night porter in his room, just before the phone rings", () => {
  // With two, somebody else may call in the meantime.
  let state = begun(["p1"])
  expect(stateOf(state, world)).toBe(state)
  const edgarIn = ({ guests }: GameState) =>
    guests.find(({ named }) => named === "edgar")!
  expect(edgarIn(state).plan).toBe("stay")
  let steps = 0
  while (!edgarIn(state).onCall) {
    state = tick(world, state, {})
    steps += 1
    expect(steps).toBeLessThan(LONGEST)
  }
  expect(stateOf(state, world)).toBe(state)
})

it("comes to an end by itself with nobody playing: he checks out, and nobody is stuck", () => {
  let state = begun(["p1"])
  let answered = 0
  let wasOnCall = false
  const { checksOut } = state.guests.find(({ named }) => named)!
  const last = (checksOut + 1) * CONFIG.stepsPerDay
  while (state.guests.some(({ named }) => named)) {
    state = tick(world, state, {})
    const isOnCall = state.guests.some(({ onCall }) => onCall)
    if (isOnCall && !wasOnCall) answered += 1
    wasOnCall = isOnCall
    if (state.step % 100 === 0 && stateOf(state, world) === null)
      expect.fail(`No such game at step ${state.step}`)
    expect(state.step).toBeLessThan(last)
  }
  expect(answered).toBeGreaterThan(1)
})
