import { describe, expect, it } from "vitest"
import { stepArrivals } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const { troubles: rules } = CONFIG
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

/** What is drawn on many days, of a few games. */
const drawn = [1, 2, 3, 4, 5, 6].flatMap((seed) => {
  let state = createGame(world, { seed, players: ["ann"] })
  return DAYS.map((day) => {
    const morning = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state.troubles
  })
})

describe("a day on which Kevin Strand comes", () => {
  it("is one of some later days, on which nothing else goes wrong", () => {
    const his = drawn.filter(({ alarms }) => alarms)
    const share = (100 * his.length) / drawn.length
    expect(share).toBeGreaterThan(rules.alarms.percent * 0.6)
    expect(share).toBeLessThan(rules.alarms.percent * 1.4)
    for (const { rain, mouseAt } of his)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
  })

  const day = 2
  const due = [day * DAY + 11 * HOUR, day * DAY + 11 * HOUR + 1]
  const comesOn = (alarms?: true): GameState => {
    const noon = at(fridayNight(world), due[1] + 1)
    const { guests, ...left } = noon
    const troubles = { random: 1, day, ...(alarms && { alarms }) }
    void guests
    const arrivals = { day, came: 0, due }
    const empty = { ...left, guests: [], troubles, arrivals }
    return { ...empty, ...stepArrivals(world, empty, CONFIG) }
  }

  it("has the first who comes in be him, for one night", () => {
    const { guests, troubles } = comesOn(true)
    const [kevin, other] = guests
    expect(troubles.alarms).toBeUndefined()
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
    const troubles = {
      ...whole.troubles,
      mouseAt: due[0],
      alarms: true as const,
    }
    expect(stateOf({ ...whole, troubles }, world)).toBeNull()
  })
})
