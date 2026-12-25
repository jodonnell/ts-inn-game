import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { EVENTS, eventOnDemand } from "@/src/sim/onDemand"
import { innWorld as world } from "@/src/sim/rooms"
import { until } from "./saturday"

const OPTIONS = { seed: 1, players: ["ann"] }

it("has a bus stop soon after the start of a game that asks for it", () => {
  const start = eventOnDemand(world, "tour-bus", OPTIONS, CONFIG)!
  expect(stateOf(start, world)).toBe(start)
  expect(start.bus).toBeNull()
  expect(start.troubles.day).toBeGreaterThanOrEqual(CONFIG.troubles.fromDay)
  const states = until(world, start, ({ bus }) => bus !== null, {
    latest: Infinity,
  })
  expect(states.length).toBeLessThan(20 * CONFIG.stepsPerSecond)
  expect(stateOf(states.at(-1), world)).toBe(states.at(-1))
})

it("knows no other event", () => {
  expect(EVENTS).toEqual(["tour-bus"])
  for (const name of ["goose", "", null])
    expect(eventOnDemand(world, name, OPTIONS, CONFIG)).toBeUndefined()
})
