import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { lootInHand } from "@/src/sim/loot"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"

/** A minute and a half. */
const LONGEST = 1800

it("begins a game with three guests, one of whom soon carries something off", () => {
  let state = rehearsalOf(world, "thief", ["p1", "p2"])!
  expect(stateOf(state, world)).toBe(state)
  expect(state.guests.map(({ plan }) => plan)).toEqual(["stay", "stay", "stay"])
  for (const { place } of state.players)
    expect(roomAt(world, place)).toBe("hallway")
  const isSeen = ({ guests }: GameState) =>
    guests.some((guest) => lootInHand(guest) !== undefined)
  for (let steps = 0; !isSeen(state); steps += 1) {
    expect(steps).toBeLessThan(LONGEST)
    state = tick(world, state, {})
  }
  expect(stateOf(state, world)).toBe(state)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "nothing", ["p1"])).toBeUndefined()
})
