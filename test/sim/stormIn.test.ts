import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { weatherIn } from "@/src/sim/weather"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const { troubles: rules, stormIn } = CONFIG

/** What is drawn on many days of some games. */
const DRAWN = [1, 2, 3, 4, 5].flatMap((seed) => {
  let state = createGame(world, { seed, players: ["ann"] })
  return Array.from({ length: 60 }, (_, i) => {
    const morning = at(state, (rules.fromDay + i) * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state.troubles
  })
})
const stormy = DRAWN.filter((troubles) => troubles.stormIn)

describe("a day on which nobody goes out", () => {
  it("comes on some later days, about as often as it says", () => {
    const share = (100 * stormy.length) / DRAWN.length
    expect(share).toBeGreaterThan(rules.stormIn.percent * 0.5)
    expect(share).toBeLessThan(rules.stormIn.percent * 1.6)
    expect(DRAWN.every(({ day }) => day >= rules.fromDay)).toBe(true)
  })

  it("storms from before anybody goes out, as hard as on the first day, and is over by the evening", () => {
    for (const troubles of stormy) {
      const { from, until } = troubles.rain!
      const midnight = troubles.day * DAY
      expect(from).toBeLessThan(midnight + stormIn.comes.from)
      expect(until).toBeGreaterThan(midnight + stormIn.comes.to)
      expect(until).toBeLessThanOrEqual(midnight + CONFIG.bedtime.from)
      const noon = stepsIn((from + until) / 2 - CONFIG.startMinute, CONFIG)
      expect(minutesAt(noon, CONFIG)).toBeGreaterThan(from)
      expect(weatherIn({ troubles }, CONFIG)(noon)).toBe(1)
      expect(troubles.cutAt).toBeUndefined()
      expect(troubles.mouseAt).toBeUndefined()
    }
  })

  it("has a few people come in for shelter, one after another", () => {
    for (const { day, stormIn: { due } = { due: [] } } of stormy) {
      expect(due.length).toBeGreaterThanOrEqual(stormIn.shelter.from)
      expect(due.length).toBeLessThan(stormIn.shelter.to)
      due.forEach((each, i) => {
        expect(each).toBeGreaterThanOrEqual(day * DAY + stormIn.comes.from)
        expect(each).toBeLessThan(day * DAY + stormIn.comes.to)
        if (i > 0)
          expect(each - due[i - 1]).toBeGreaterThanOrEqual(stormIn.apart)
      })
    }
  })

  it("must be one with rain, and with nobody to come on another", () => {
    const day = 1
    const noon = day * DAY + 12 * HOUR
    const of = (troubles: Partial<GameState["troubles"]>): GameState => ({
      ...at(fridayNight(world), noon),
      troubles: { random: 1, day, ...troubles },
    })
    const rain = { from: noon - 5 * HOUR, until: noon + 5 * HOUR }
    const fine = of({ rain, stormIn: { due: [noon + 1] } })
    expect(stateOf(fine, world)).toBe(fine)
    for (const wrong of [
      of({ stormIn: { due: [] } }),
      of({ rain, stormIn: { due: [noon + DAY] } }),
      of({ rain, stormIn: { due: Array(20).fill(noon + 1) } }),
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})
