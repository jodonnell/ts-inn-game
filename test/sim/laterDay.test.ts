import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"

const players = ["ann", "bob"]
const { fromDay } = CONFIG.troubles

describe("a game that begins on a later day", () => {
  const morning = laterDay(world, { seed: 1, players, event: "stuck-bell" })

  it("is one like any other, with guests, on the first day of such", () => {
    expect(stateOf(morning, world)).toBe(morning)
    expect(morning.players.map(({ id }) => id)).toEqual(players)
    expect(todayOf(morning, CONFIG)).toBe(fromDay)
    expect(morning.guests.length).toBeGreaterThan(1)
  })

  it("begins shortly before the event does", () => {
    expect(morning.bell).toBeNull()
    let state = morning
    for (let i = 0; !state.bell; i += 1) {
      if (i > 60 * CONFIG.stepsPerSecond) throw new Error("It never began")
      state = tick(world, state, {})
    }
  })

  it("is on the day that is asked for", () => {
    const day = fromDay + 4
    const later = laterDay(world, {
      seed: 1,
      players,
      event: "stuck-bell",
      day,
    })
    expect(stateOf(later, world)).toBe(later)
    expect(todayOf(later, CONFIG)).toBe(day)
  })

  it("refuses an event that there isn't", () => {
    const options = { seed: 1, players, event: "nothing" }
    expect(() => laterDay(world, options)).toThrow("nothing")
  })
})
