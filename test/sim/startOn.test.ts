import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { innWorld as world } from "@/src/sim/rooms"
import { startOn } from "@/src/sim/startOn"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

describe("a game that starts on the day of an event", () => {
  const start = startOn(world, "valuer", { seed: 1, players: ["ann", "bob"] })!

  it("is one that the inn could have, on a later day, with players up", () => {
    expect(stateOf(start, world)).toBe(start)
    expect(dayOf(timeOf(start, CONFIG), CONFIG)).toBe(CONFIG.troubles.fromDay)
    for (const { reads, inBed } of start.players)
      expect([reads, inBed]).toEqual([undefined, undefined])
  })

  it("has the valuer come soon, with the good things there before him", () => {
    let state: GameState = tick(world, start, {})
    expect(Object.keys(state.bags)).toEqual(GOODS.map(({ id }) => id))
    expect(state.valuer!.here).toBeUndefined()
    const { stepsPerSecond } = CONFIG
    for (let i = 0; i < 45 * stepsPerSecond && !state.valuer!.here; i += 1)
      state = tick(world, state, {})
    expect(state.valuer!.here).toBeDefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("is none for an event that there isn't", () => {
    const players = ["ann"]
    expect(startOn(world, "nothing", { seed: 1, players })).toBeUndefined()
  })
})
