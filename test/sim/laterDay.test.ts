import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { isLoose } from "@/src/sim/mice"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { minutesOf } from "./saturday"

const players = ["ann", "bob"]
const { fromDay } = CONFIG.troubles

describe("a game that begins on a later day", () => {
  const wet = laterDay(world, { seed: 1, players, event: "rain" })

  it("is one like any other, with guests, on the first day the event may come", () => {
    expect(stateOf(wet, world)).toBe(wet)
    expect(wet.players.map(({ id }) => id)).toEqual(players)
    expect(todayOf(wet, CONFIG)).toBe(
      LATER_EVENTS.find(({ id }) => id === "rain")!.fromDay,
    )
    expect(wet.guests.length).toBeGreaterThan(1)
    for (const { checksOut } of wet.guests)
      expect(checksOut).toBeGreaterThanOrEqual(fromDay)
  })

  it("begins shortly before the event does", () => {
    const [{ at }] = wet.troubles.due
    expect(wet.troubles.rain).toBeUndefined()
    let state = wet
    while (!state.troubles.rain) {
      expect(minutesOf(state)).toBeLessThan(at)
      state = tick(world, state, {})
    }
    expect(state.step - wet.step).toBeLessThan(60 * CONFIG.stepsPerSecond)
  })

  it("is on the day that is asked for, and has what the event comes in", () => {
    const day = fromDay + 4
    const dark = laterDay(world, { seed: 1, players, event: "power", day })
    expect(stateOf(dark, world)).toBe(dark)
    expect(todayOf(dark, CONFIG)).toBe(day)
    expect(dark.troubles.rain).toBeDefined()
    expect(dark.power).toBeNull()
  })

  it("has nothing left of the first day", () => {
    const quiet = laterDay(world, { seed: 1, players, event: "mouse" })
    expect(Object.values(quiet.mice).some(isLoose)).toBe(false)
    expect(quiet.goose).toBe("gone")
    expect(quiet.closedRooms).toEqual([])
  })
})
