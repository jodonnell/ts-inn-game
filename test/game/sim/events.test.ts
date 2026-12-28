import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { drawnFor } from "@/src/game/sim/events/draw"
import { TOWN_EVENTS } from "@/src/game/sim/events/list"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { WholeState } from "@/src/game/sim/state"
import { openingInTown, SKIP_OPENING } from "@/src/game/sim/opening"
import { withWeather } from "@/src/game/sim/weather"
import { MINUTES_PER_DAY, timeOf, todayOf } from "@/src/sim/clock"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { innWorld } from "@/src/sim/rooms"
import { weatherAt } from "@/src/shared/sim/weather"
import { nowOf } from "@/src/game/sim/weather"
import { rainIn } from "@/src/sim/storm"
import { after, atTime, begun, pressing, withTown } from "./days"

/* What a day at the inn brings in a game with a town: when, and how often. */

/** What each of so many days after the first brings. */
const daysOf = (seed: number, count = 120) => {
  let state: WholeState = {
    // Some of them need what somebody has brought home.
    ...withTown(begun(), { had: ["food"], fevered: 0 }),
    troubles: { random: seed, day: 0, seen: [], due: [] },
  }
  return Array.from({ length: count }, (_, i) => {
    state = { ...state, troubles: drawnFor(state, i + 1, CONFIG) }
    return state.troubles.due
  })
}
const SEEDS = [1, 2, 3, 4, 5]

describe("what goes wrong on the days of a game with a town", () => {
  it("is nothing on the day it begins, and is drawn as each day after that does", () => {
    const first = after(begun(), 1)
    const today = todayOf(first, CONFIG)
    expect(first.troubles).toMatchObject({ day: today, due: [] })
    const next = after(atTime(first, CONFIG.newDay + MINUTES_PER_DAY - 1), 40)
    expect(next.troubles.day).toBe(today + 1)
    expect(stateOf(next, innWorld)).not.toBeNull()
  })

  it("is one thing at most, on about every second day", () => {
    for (const seed of SEEDS) {
      const days = daysOf(seed)
      expect(Math.max(...days.map(({ length }) => length))).toBe(1)
      const share = days.flat().length / days.length
      expect(share).toBeGreaterThan(0.35)
      expect(share).toBeLessThan(0.65)
    }
  })

  it("is something new for the first weeks, as often as later", () => {
    const some = SEEDS.map((seed) => daysOf(seed, 24).flat().length / 24)
    const share = some.reduce((sum, each) => sum + each, 0) / some.length
    expect(share).toBeGreaterThan(0.4)
  })

  it("is never the same again before most others have been, and all of it comes", () => {
    for (const seed of SEEDS) {
      const ids = daysOf(seed)
        .flat()
        .map(({ id }) => id)
      ids.forEach((_, i) => {
        // One, and more than half of the others
        const most = ids.slice(i, i + 1 + Math.ceil(TOWN_EVENTS.length / 2))
        expect(new Set(most).size).toBe(most.length)
      })
      expect(new Set(ids).size).toBe(TOWN_EVENTS.length)
    }
  })

  it("has the old ones of the inn among it", () => {
    for (const each of LATER_EVENTS) expect(TOWN_EVENTS).toContain(each)
  })

  it("isn't taken from a friend's window if there is no such thing", () => {
    const state = after(begun(), 1)
    const troubles = { ...state.troubles, seen: ["nope"] }
    expect(stateOf({ ...state, troubles }, innWorld)).toBeNull()
  })
})

/** That something of an old one goes on, by what it leaves in the state. */
const GOES_ON: Readonly<Record<string, (state: WholeState) => boolean>> = {
  mouse: ({ mice }) =>
    Object.values(mice).some((each) => typeof each === "object"),
  cold: () => true,
  dog: ({ dogComesOn, dog }) => dogComesOn !== undefined || dog !== undefined,
  "roof-leaks": ({ buckets }) => Object.keys(buckets).length > 0,
  "storm-in": ({ stormIn }) => stormIn !== null,
  thief: ({ thiefWaits, guests }) =>
    thiefWaits !== undefined || guests.some(({ thief }) => thief),
}

describe.each([[["ann"]], [["ann", "bob"]]])("for %j", (players) => {
  it.each(LATER_EVENTS.map(({ id }) => id))(
    "%s comes into an inn with a town around it",
    (event) => {
      const begins = eventInTown(innWorld, { seed: 5, players, event })
      const { at } = begins.troubles.due[0]
      const left = Math.max(0, at - timeOf(begins, CONFIG))
      expect(left).toBeLessThan(60)
      // Twelve and a half steps are a minute
      const state = after(begins, Math.ceil(left * 12.5) + 20)
      expect(GOES_ON[event](state)).toBe(true)
      expect(state.town).toBeDefined()
      expect(stateOf(state, innWorld)).not.toBeNull()
    },
  )
})

it("storms in the street for as long as it does at the inn", () => {
  const options = { seed: 5, players: ["ann"], event: "storm-in" }
  const state = after(eventInTown(innWorld, options), 200)
  const inside = rainIn(state, state.step, CONFIG)
  expect(inside).toBeGreaterThan(0.5)
  expect(weatherAt(state.weather!, nowOf(state)).strength).toBeCloseTo(inside)
  expect(withWeather(state, "dry").weather).toBeDefined()
})

it("brings nothing in the opening, nor on the first morning after it", () => {
  let state = openingInTown(innWorld, { seed: 5, players: ["ann"] })
  const isQuiet = ({ town, troubles, step }: WholeState) =>
    town!.events === undefined &&
    (troubles.due.length === 0 || todayOf({ step }, CONFIG) > 0)
  for (let i = 0; i < 100; i += 1) {
    state = after(state, 1)
    expect(isQuiet(state)).toBe(true)
  }
  expect(state.town!.opening).toBeDefined()
  state = after(state, 1, { ann: { ...pressing, choice: SKIP_OPENING } })
  expect(state.town!.opening).toBeUndefined()
  expect(todayOf(state, CONFIG)).toBe(0)
  while (todayOf(state, CONFIG) === 0) {
    expect(isQuiet(state)).toBe(true)
    state = after(state, 50)
  }
})
