import { describe, expect, it } from "vitest"
import {
  afternoonInTown,
  firstTripInTown,
  nightInTown,
} from "@/src/game/sim/begin"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { nightMinute } from "@/src/game/sim/stepTown"
import { strollInTown } from "@/src/game/sim/tryOut"
import { nowOf, strikesOut, withWeather } from "@/src/game/sim/weather"
import { NIGHTS } from "@/src/outside/town/sim/map/town"
import { DAY } from "@/src/outside/town/sim/hours"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import {
  spellsOn,
  STEPS_PER_MINUTE,
  strikesAbout,
  weatherAt,
  type Spell,
} from "@/src/shared/sim/weather"
import { cutStrikes } from "@/src/sim/lightning"
import { MINUTES_PER_DAY, todayOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { rainIn, stormStrengthAt } from "@/src/sim/storm"
import { after, begun, hidden, until, withTown } from "./days"

/* The weather of a whole game: the same at the inn and in the street, whoever looks. */

const options = { seed: 5, players: ["ann"] }
/** How hard it rains by what those outside go by, and by the rules of the inn. */
const outside = (state: WholeState) =>
  weatherAt(state.weather!, nowOf(state)).strength
const atInn = (state: WholeState) => rainIn(state, state.step, CONFIG)

describe.each([[["ann"]], [["ann", "bob"]]])(
  "the weather of a game in the town of %j",
  (players) => {
    const first = begun(players)
    const today = todayOf(first, CONFIG)

    it("begins as wet as that day has always been", () => {
      expect(atInn(first)).toBeGreaterThan(0)
      expect(atInn(first)).toBeCloseTo(stormStrengthAt(first.step, CONFIG))
      expect(stateOf(first, innWorld)).not.toBeNull()
    })

    it("goes on for as long as anybody plays, and never runs out", () => {
      const days = Array.from({ length: 40 }, (_, i) => today + 200 + i)
      const wet = days.filter((day) => spellsOn(first.weather!, day).length > 0)
      expect(wet.length).toBeGreaterThan(5)
      expect(wet.length).toBeLessThan(25)
    })

    it("begins outside while all are out, and is there as they come home", () => {
      const out = hidden(first)
      const now = nowOf(out)
      const spell: Spell = {
        ...{
          is: "rain",
          from: Math.floor(now) + 10,
          full: Math.ceil(now) + 20,
        },
        ...{ clearsFrom: Math.ceil(now) + 200, over: Math.ceil(now) + 260 },
        ...{ strength: 0.7, seed: 3 },
      }
      const weather = {
        seed: 5,
        first: { day: today, spells: [spell] },
      }
      const dry: WholeState = { ...out, weather }
      expect(outside(dry)).toBe(0)
      const wet = until(dry, (state) => outside(state) > 0.6)
      expect(wet.yard).toBeDefined()
      expect(atInn(wet)).toBe(outside(wet))
      const inDoor = Object.fromEntries(
        Object.entries(wet.yard!.fighters).map(([id, each]) => [
          id,
          { ...each, ...middleOf(TOWN.home.door) },
        ]),
      )
      const home = until(
        { ...wet, yard: { ...wet.yard!, fighters: inDoor } },
        ({ yard }) => yard === undefined,
      )
      expect(atInn(home)).toBeGreaterThan(0.6)
      expect(home.weather).toEqual(weather)
    })
  },
)

it("is another in another game, and the same in the same one", () => {
  const daysOf = (seed: number) => {
    const { weather } = begun(["ann"], seed)
    return Array.from({ length: 30 }, (_, day) => spellsOn(weather!, day + 3))
  }
  expect(daysOf(5)).not.toEqual(daysOf(6))
  const again = afternoonInTown(innWorld, options)
  expect(again.weather).toEqual(begun().weather)
})

it("goes on by the inn's clock on the first trip, though its evening stands still", () => {
  const trip = firstTripInTown(innWorld, options)
  const later = after(trip, 100)
  expect(nightMinute(later, CONFIG)).toBe(nightMinute(trip, CONFIG))
  expect(nowOf(later)).toBeGreaterThan(nowOf(trip))
})

it("is drawn between two steps as well", () => {
  const { step } = begun()
  expect(nowOf(begun(), 0.5)).toBeGreaterThan(nowOf(begun()))
  expect(nowOf(begun(), 0.5)).toBeLessThan(
    nowOf({ ...begun(), step: step + 1 }),
  )
})

describe("weather that is asked for", () => {
  const night = nightInTown(innWorld, options)
  const beginnings: readonly (readonly [string, WholeState])[] = [
    ["afternoon", begun()],
    ["night", night],
    ["first trip", firstTripInTown(innWorld, options)],
    ["stroll", strollInTown(innWorld, { ...options, hour: 12 })],
  ]
  it.each(beginnings)("is there right away, and stays, on a %s", (_, state) => {
    for (const later of [0, 1, 7]) {
      const at = nowOf(state) + later * MINUTES_PER_DAY
      const how = (what: Parameters<typeof withWeather>[1]) =>
        weatherAt(withWeather(state, what).weather!, at)
      expect(how("dry")).toMatchObject({ is: "dry", strength: 0 })
      expect(how("rain")).toMatchObject({ is: "rain" })
      expect(how("rain").strength).toBeGreaterThan(0.5)
      expect(how("thunderstorm")).toMatchObject({
        ...{ is: "thunderstorm", strength: 1 },
      })
    }
    const wet = withWeather(state, "rain")
    expect(stateOf(wet, innWorld)).not.toBeNull()
  })
})

it("has the same lightning in the street as at the inn, also while the power is out", () => {
  const storm = withWeather(begun(), "thunderstorm")
  const strikes = strikesAbout(storm.weather!, nowOf(storm))
  expect(strikes.length).toBeGreaterThan(5)
  expect(strikesOut(storm)).toEqual(strikes)
  const out = storm.step - 200
  const dark = { ...storm, power: { out, work: 0 } }
  const inSteps = (step: number) =>
    Math.round(nowOf({ step }) * STEPS_PER_MINUTE)
  const struck = strikesOut(dark)
  const since = struck.filter(({ step }) => step >= inSteps(out))
  expect(since[0]).toEqual({ step: inSteps(out), thunderAfter: 0 })
  expect(since.map(({ step }) => step)).toEqual(
    cutStrikes(dark, CONFIG).map(({ step }) => inSteps(step)),
  )
})

it("rains on some nights of a stroll, and on the others not", () => {
  const rains = Array.from({ length: NIGHTS }, (_, i) =>
    outside(strollInTown(innWorld, { ...options, night: i })),
  )
  expect(rains.flatMap((rain, i) => (rain > 0 ? [i] : []))).toEqual([2, 5, 7])
})

it("is dry on the first evening, on which everybody learns how it goes", () => {
  const evening = nightInTown(innWorld, { ...options, hour: DAY.evening / 60 })
  expect(outside(evening)).toBe(0)
  expect(withTown(evening, {}).weather).toBe(evening.weather)
})
