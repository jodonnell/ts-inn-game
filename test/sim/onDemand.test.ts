import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isEventId, withEventSoon } from "@/src/sim/onDemand"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { stepsIn } from "@/src/sim/clock"
import { tick } from "@/src/sim/tick"
import { at, DAY, fridayNight, HOUR } from "./saturday"

it("knows the events that can be asked for", () => {
  expect(isEventId("room-numbers")).toBe(true)
  for (const other of [null, "", "toString", "earthquake"])
    expect(isEventId(other)).toBe(false)
})

it.each([
  ["as play begins", createGame(world, { seed: 1, players: ["ann"] })],
  [
    "in the opening scene",
    createGame(world, { seed: 1, players: ["ann"], scene: true }),
  ],
  ["on a later day", at(fridayNight(world), 2 * DAY + 12 * HOUR)],
])("has the numbers fall off soon if asked to %s", (_, start) => {
  const asked = withEventSoon(start, "room-numbers", CONFIG)
  expect(stateOf(asked, world)).toBe(asked)
  let state = asked
  const most = stepsIn(5, CONFIG) + CONFIG.stepsPerSecond * 60
  for (let i = 0; i < most && Object.keys(state.numbers).length === 0; i += 1)
    state = tick(world, state, {})
  expect(Object.keys(state.numbers)).toHaveLength(
    Object.keys(world.guestRooms).length,
  )
})
