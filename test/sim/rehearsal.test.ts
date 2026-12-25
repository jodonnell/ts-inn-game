import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { earlyIn, isSeated, playedUntil } from "./earlyMorning"

it("begins a game on a later morning, just before somebody comes in too early", () => {
  const start = rehearsalOf(world, "early-guest", ["p1"])!
  expect(stateOf(start, world)).toBe(start)
  expect(earlyIn(start)).toBeUndefined()
  // Somebody else leaves that day, so that there will be a room to clean.
  const today = start.troubles.day
  expect(start.guests.some(({ checksOut }) => checksOut === today)).toBe(true)
  const states = playedUntil(start, isSeated, { most: 60 })
  expect(stateOf(states.at(-1)!, world)).toBe(states.at(-1))
  const hasLeft = ({ payments }: (typeof states)[number]) => payments.length > 0
  playedUntil(states.at(-1)!, hasLeft)
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "nothing", ["p1"])).toBeUndefined()
})
