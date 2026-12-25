import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { plumberDay } from "@/src/sim/plumberDay"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

describe.each([true, false])("a day with a plumber, real: %s", (isReal) => {
  const start = plumberDay(world, {
    ...{ seed: 1, players: ["ann", "bob"] },
    isReal,
  })

  it("begins shortly before he comes in", () => {
    expect(stateOf(start, world)).toBe(start)
    expect(start.troubles.day).toBe(CONFIG.troubles.fromDay)
    expect(start.players.map(({ id }) => id)).toEqual(["ann", "bob"])
    const him = start.guests.find(({ plumber }) => plumber)!
    expect(him.plan).toBe("comeIn")
    expect(him.plumber!.isReal).toBe(isReal)
    // For whom he can make it worse
    expect(start.guests.filter(({ room }) => room !== null)).not.toEqual([])
  })

  it("goes on by the usual rules, until he waits at the desk", () => {
    const himIn = ({ guests }: GameState) =>
      guests.find(({ plumber }) => plumber)!
    let state = start
    for (let i = 0; himIn(state).plan === "comeIn"; i += 1) {
      if (i > stepsIn(60, CONFIG)) throw new Error("He never gets there")
      state = tick(world, state, {})
    }
    const him = himIn(state)
    expect(him.plan).toBe("wait")
    expect(stateOf(state, world)).toBe(state)
  })
})
