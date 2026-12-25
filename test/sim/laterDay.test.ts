import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { isCold } from "@/src/sim/cold"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { minutesOf } from "./saturday"

const players = ["ann", "bob"]

describe("a game that begins on a later day", () => {
  it("is one like any other, shortly before a freezing evening", () => {
    const start = laterDay(world, { seed: 1, players, event: "cold" })
    expect(stateOf(start, world)).toBe(start)
    expect(start.players.map(({ id }) => id)).toEqual(players)
    expect(todayOf(start, CONFIG)).toBe(CONFIG.troubles.fromDay)
    expect(start.guests.length).toBeGreaterThan(1)
    let state = start
    while (!isCold(state, CONFIG)) state = tick(world, state, {})
    expect(minutesOf(state) - minutesOf(start)).toBeLessThan(60)
  })

  it("is on the day that is asked for", () => {
    const day = CONFIG.troubles.fromDay + 3
    const start = laterDay(world, { seed: 1, players, event: "cold", day })
    expect(stateOf(start, world)).toBe(start)
    expect(todayOf(start, CONFIG)).toBe(day)
  })
})
