import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { innWorld as world } from "@/src/sim/rooms"
import { tick } from "@/src/sim/tick"
import { DAY, minutesOf } from "./saturday"

const players = ["ann", "bob"]

describe("a game that begins on a later day, shortly before a skunk comes", () => {
  const day = CONFIG.troubles.fromDay + 1
  const start = laterDay(world, { seed: 1, players, event: "skunk", day })

  it("is one like any other, with guests, on the day asked for", () => {
    expect(stateOf(start, world)).toBe(start)
    expect(start.players.map(({ id }) => id)).toEqual(players)
    expect(Math.floor(minutesOf(start) / DAY)).toBe(day)
    expect(start.guests.length).toBeGreaterThan(1)
  })

  it("has the skunk come soon, and nothing else", () => {
    const { troubles, skunk } = start
    expect(skunk).toBeUndefined()
    expect(troubles.rain ?? troubles.mouseAt).toBeUndefined()
    let state = start
    while (!state.skunk && state.step < start.step + 60 * CONFIG.stepsPerSecond)
      state = tick(world, state, {})
    expect(state.skunk).toBeDefined()
  })

  it("throws for an event that there isn't", () => {
    expect(() => laterDay(world, { seed: 1, players, event: "yeti" })).toThrow(
      /yeti/,
    )
  })
})
