import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { isEvent, withEvent } from "@/src/sim/onDemand"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

it("has the inspector come at once, on any day, but not in the opening scene", () => {
  const players = ["ann"]
  const game = createGame(world, { seed: 1, players })
  const now = withEvent(world, game, "inspector")
  expect(now.inspector?.place).toEqual(world.wayOut)
  expect(stateOf(now, world)).toBe(now)
  const scene = createGame(world, { seed: 1, players, scene: true })
  expect(withEvent(world, scene, "inspector")).toBe(scene)
})

it("knows what there is to ask for", () => {
  expect(isEvent("inspector")).toBe(true)
  for (const other of [null, "", "toString", "nothing"])
    expect(isEvent(other)).toBe(false)
})
