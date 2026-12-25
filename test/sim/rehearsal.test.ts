import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { isNight } from "@/src/sim/bedtime"
import { CONFIG } from "@/src/sim/config"
import { rehearsalOf } from "@/src/sim/rehearsal"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { DAY, minutesOf } from "./saturday"

it("begins a game as players get up on the morning after the clocks went back", () => {
  const state = rehearsalOf(world, "clocks", ["p1", "p2"])!
  expect(state.players.map(({ id }) => id)).toEqual(["p1", "p2"])
  expect(isNight(state)).toBe(false)
  for (const { inBed, reads } of state.players)
    expect([inBed, reads]).toEqual([undefined, undefined])
  const { day, clocksBack } = state.troubles
  expect(clocksBack).toBe(true)
  expect(day).toBeGreaterThanOrEqual(CONFIG.troubles.fromDay)
  expect(minutesOf(state) - day * DAY).toBeCloseTo(CONFIG.bedtime.wakeAt, -1)
  const early = state.guests.filter(({ hourOff }) => hourOff)
  expect(early.length).toBeGreaterThan(1)
  expect(state.guests.length).toBeGreaterThan(early.length)
  expect(stateOf(state, world)).toBe(state)
  expect(tick(world, state, {}).step).toBe(state.step + 1)
})

it("has two of them come out too early, one of them for a coffee", () => {
  let state = rehearsalOf(world, "clocks", ["p1"])!
  const plans = new Map<string, string>()
  while (minutesOf(state) % DAY < CONFIG.coffee.from) {
    for (const { id, hourOff, plan } of state.guests)
      if (hourOff === "about" && !plans.has(id)) plans.set(id, plan)
    state = tick(world, state, {})
  }
  expect(plans.size).toBeGreaterThan(1)
  expect([...plans.values()]).toContain("getCoffee")
})

it("knows of no other trouble", () => {
  expect(rehearsalOf(world, "nothing", ["p1"])).toBeUndefined()
})
