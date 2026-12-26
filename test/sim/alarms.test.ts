import { describe, expect, it } from "vitest"
import { stepArrivals } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type TimeRange } from "@/src/sim/config"
import type { LaterEvent } from "@/src/sim/pickEvents"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { at, DAY, fridayNight, HOUR } from "./saturday"

/** Once all who are due have come in, one in each step. */
const allIn = (state: GameState): GameState => {
  const next = { ...state, ...stepArrivals(world, state, CONFIG) }
  return next.guests.length === state.guests.length ? next : allIn(next)
}

describe("a day on which Kevin Strand comes", () => {
  const day = 2
  const due = [day * DAY + 11 * HOUR, day * DAY + 11 * HOUR + 1]
  const alarms = LATER_EVENTS.find(({ id }) => id === "alarms")!
  const comesOn = (isHis?: true, other?: LaterEvent): GameState => {
    const noon = at(fridayNight(world), due[1] + 1)
    const { guests, ...left } = noon
    const troubles = { random: 1, day, due: [], seen: [] }
    void guests
    const arrivals = { day, came: 0, due }
    const empty = { ...left, guests: [], troubles, arrivals }
    const before = other?.start(world, empty, CONFIG) ?? empty
    const start = isHis ? alarms.start(world, before, CONFIG) : before
    return allIn(start)
  }

  it("begins before anybody comes in on it", () => {
    const { to } = alarms.comes as TimeRange
    expect(to).toBeLessThanOrEqual(CONFIG.arrivals.later.comes.from)
  })

  it("can be that of the night porter too, who comes in before or after him", () => {
    const porter = LATER_EVENTS.find(({ id }) => id === "edgar")!
    expect(comesOn(true, porter).guests.map(({ named }) => named)).toEqual([
      ...["edgar", "kevin"],
    ])
  })

  it("has the first who comes in be him, for one night", () => {
    const { guests, troubles } = comesOn(true)
    const [kevin, other] = guests
    expect(troubles.named).toBeUndefined()
    expect(kevin).toMatchObject({
      ...{ named: "kevin", personality: "hurried", trait: "earlyBird" },
      ...{ purpose: "work", cameOn: day, checksOut: day + 1 },
    })
    expect(other.named).toBeUndefined()
    expect(comesOn().guests.some(({ named }) => named)).toBe(false)
  })

  it("can be saved, with him in the inn", () => {
    const state = { ...comesOn(true), keys: {} }
    const { keys } = createGame(world, { seed: 1, players: ["ann"] })
    const onRack = Object.fromEntries(
      Object.keys(keys).map((room) => [room, "rack" as const]),
    )
    const whole = { ...state, keys: onRack, step: state.step + 1 }
    expect(stateOf(whole, world)).toBe(whole)
    const wrong = { ...whole.troubles, named: ["nobody"] }
    expect(stateOf({ ...whole, troubles: wrong }, world)).toBeNull()
  })
})
