import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { hasLoot } from "@/src/sim/loot"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { morning, NEVER, untilSo } from "./downstairs"
import { at, DAY, HOUR, minutesOf } from "./saturday"

/*
 * On which days one of the guests is a thief, and who that is: see troubles.ts.
 */

const { thief: rules, fromDay } = CONFIG.troubles
const DAYS = Array.from({ length: 60 }, (_, i) => i)
/** What is drawn on each of these days, of one game. */
const drawnOn = (seed: number): GameState[] => {
  let state = createGame(world, { seed, players: ["ann"] })
  return DAYS.map((day) => {
    const early = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...early, ...stepTroubles(world, early, CONFIG) }
    return state
  })
}

describe("a day with a thief", () => {
  const days = [1, 2, 3, 4, 5, 6].flatMap(drawnOn).map((each) => each.troubles)
  const withThief = days.filter(({ thiefAt }) => thiefAt !== undefined)

  it("is some later day on which nothing else goes wrong, about as often as it says", () => {
    const share = (100 * withThief.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.5)
    expect(share).toBeLessThan(rules.percent * 1.5)
    for (const { day, thiefAt, rain, mouseAt } of withThief) {
      expect(day).toBeGreaterThanOrEqual(fromDay)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
      expect(thiefAt! - day * DAY).toBeGreaterThanOrEqual(rules.comes.from)
      expect(thiefAt! - day * DAY).toBeLessThan(rules.comes.to)
    }
  })

  const noon = 12 * HOUR
  const rooms = ["room-2", "room-3", "room-4"]
  const before = (seed = 1): GameState => ({
    ...morning({
      ...{ rooms, minutes: noon },
      change: { busyUntil: noon + 9 * HOUR },
    }),
    troubles: { random: seed, day: 0, thiefAt: noon + 5 },
  })
  const thievesIn = ({ guests }: GameState) =>
    guests.filter(({ thief }) => thief !== undefined)

  it("has one of those who are in be it, by chance, who takes something soon", () => {
    const start = before()
    const states = untilSo(
      start,
      ({ guests }) => guests.some(hasLoot),
      ...([NEVER, 2 * HOUR] as const),
    )
    const first = states.find((state) => thievesIn(state).length > 0)!
    expect(minutesOf(first)).toBeGreaterThanOrEqual(noon + 5)
    expect(minutesOf(first)).toBeLessThan(noon + 6)
    for (const state of states)
      expect(thievesIn(state).length).toBeLessThanOrEqual(1)
    expect(first.troubles.thiefAt).toBeUndefined()
    expect(stateOf(first, world)).toBe(first)
    const who = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const isOne = (state: GameState) => thievesIn(state).length > 0
      const [one] = thievesIn(
        untilSo(before(seed * 7919), isOne, NEVER, HOUR).at(-1)!,
      )
      return one.room
    })
    expect(new Set(who).size).toBeGreaterThan(1)
  })

  it("never has somebody be it who works in the lobby, or on a day that is over", () => {
    const state = before()
    const works = {
      ...state,
      guests: state.guests.map((guest) => ({
        ...guest,
        ...{ purpose: "work" as const, worksHere: true as const },
      })),
    }
    const past = {
      ...state,
      troubles: { random: 1, day: -1, thiefAt: 5 },
    }
    for (const start of [works, past])
      expect(
        untilSo(
          start,
          (each) => minutesOf(each) > noon + 10,
          ...([NEVER, HOUR] as const),
        ).some((each) => thievesIn(each).length > 0),
      ).toBe(false)
  })

  it("is kept by a save, and must be the day it is drawn for", () => {
    const state = before()
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { troubles: state.troubles } },
    })
    for (const wrong of [
      { thiefAt: DAY + noon },
      { mouseAt: noon },
      { rain: { from: noon, until: noon + 60 } },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })
})
