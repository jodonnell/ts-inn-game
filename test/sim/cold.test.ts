import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isCold } from "@/src/sim/cold"
import { isFireLow, stoveIn } from "@/src/sim/fire"
import type { Inputs } from "@/src/sim/input"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import type { Place } from "@/src/sim/world"
import { morning } from "./downstairs"
import { at, DAY, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"
import { atEase, awakeSince } from "./tired"

const { cold: rules, fromDay } = CONFIG.troubles
const FROM = fromDay * DAY + 15 * HOUR
const COLD = { from: FROM, until: FROM + rules.lasts }
const stove = stoveIn(world.rooms.lobby)!
const BY_STOVE: Place = {
  x: stove.x + stove.width / 2 + 1,
  y: stove.y + stove.height + CONFIG.playerHalfSize + 1,
}
const ROOMS = ["room-3", "room-4"]

/** An inn on a cold day, so long after it began, with its fire fed so long ago. */
const freezing = (since: number, fedAgo: number): GameState => {
  const now = FROM + since
  const start = morning({
    rooms: ROOMS,
    minutes: now,
    players: { ann: BY_STOVE },
    change: {
      ...{ decided: fromDay, ...awakeSince(now - HOUR) },
      restless: { ...atEase.restless, at: now },
    },
  })
  return {
    ...start,
    troubles: { random: 1, day: fromDay, cold: COLD },
    fire: { fed: now - fedAgo, work: 0 },
    phone: { ...start.phone, day: fromDay },
    maid: { ...start.maid, day: fromDay },
    arrivals: { day: fromDay, came: 0, due: [] },
  }
}
/** Every state for so many minutes, with whoever is by the stove holding E or not. */
const played = (start: GameState, minutes: number, feeds = false) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1) {
    const last = states.at(-1)!
    const isLow = isFireLow(last, CONFIG)
    const wasLow = i > 0 && isFireLow(states.at(-2)!, CONFIG)
    const input: Inputs = isLow && feeds ? { ann: wasLow ? HOLD : PRESS } : {}
    states.push(tick(world, last, input))
  }
  return states
}

describe("a freezing evening", () => {
  it("comes on some later days, with nothing else that goes wrong", () => {
    const seeds = [1, 2, 3, 4, 5, 6]
    const days = Array.from({ length: 60 }, (_, i) => fromDay + i)
    const drawn = seeds.flatMap((seed) => {
      let state = createGame(world, { seed, players: ["ann"] })
      return days.map((day) => {
        const start = at(state, day * DAY + CONFIG.newDay + 1)
        state = { ...start, ...stepTroubles(world, start, CONFIG) }
        return state.troubles
      })
    })
    const all = drawn.filter(({ cold }) => cold)
    const share = (100 * all.length) / drawn.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { day, cold, rain, mouseAt } of all) {
      expect(rain ?? mouseAt).toBeUndefined()
      const begins = cold!.from - day * DAY
      expect(begins).toBeGreaterThanOrEqual(rules.begins.from)
      expect(begins).toBeLessThan(rules.begins.to)
      expect(cold!.until - cold!.from).toBe(rules.lasts)
    }
  })

  it("must be on the day it is drawn for, and never with rain or a mouse", () => {
    const state = freezing(0, 0)
    expect(stateOf(state, world)).toBe(state)
    for (const wrong of [
      { cold: { from: FROM + DAY, until: COLD.until + DAY } },
      { cold: { from: COLD.until, until: FROM } },
      { rain: COLD },
      { mouseAt: FROM },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })

  it("begins and ends by itself", () => {
    expect(isCold(freezing(-1, 0), CONFIG)).toBe(false)
    expect(isCold(freezing(0, 0), CONFIG)).toBe(true)
    expect(isCold(freezing(rules.lasts, 0), CONFIG)).toBe(false)
  })

  it("has the fire burn down soon after it begins, and faster from then on", () => {
    const states = played(freezing(-1, 0), rules.firstLow + 3)
    const low = states.find((state) => isFireLow(state, CONFIG))!
    expect(minutesOf(low) - FROM).toBeGreaterThan(rules.firstLow - 2)

    const fed = played(low, rules.fireLasts + 10, true)
    const burns = fed.findIndex((state) => !isFireLow(state, CONFIG))
    const again = fed.findIndex(
      (state, i) => i > burns && isFireLow(state, CONFIG),
    )
    const lasted = minutesOf(fed[again]) - minutesOf(fed[burns])
    expect(Math.abs(lasted - rules.fireLasts)).toBeLessThanOrEqual(1)
    expect(stateOf(fed[again], world)).toBe(fed[again])
  })
})
