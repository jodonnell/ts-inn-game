import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

/** Longer than it takes the phone to ring, and him to walk to it. */
const LONGEST = 3000

it("begins a game with the night porter in his room, just before the phone rings", () => {
  let state = rehearsalOf(world, "edgar", ["p1", "p2"])!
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

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "nothing", ["p1"])).toBeUndefined()
})
