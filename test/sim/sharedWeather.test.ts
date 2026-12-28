import { describe, expect, it } from "vitest"
import {
  asked,
  firstWeather,
  weatherAt,
  type Spell,
} from "@/src/shared/sim/weather"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { dayOf, MINUTES_PER_DAY, minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { pickEvents, type LaterEvent } from "@/src/sim/pickEvents"
import { isPowerOut } from "@/src/sim/power"
import type { GameState, Guest } from "@/src/sim/state"
import { rainIn, strikesFor } from "@/src/sim/storm"
import { startStormIn } from "@/src/sim/stormIn"
import { tick } from "@/src/sim/tick"
import { forecastFor, rainOn } from "@/src/sim/weather"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_LOBBY } from "../ui/inn"
import { minutesOf, NOBODY_COMES } from "./saturday"

/*
 * The inn in a game whose weather is that of everything around it too: see weather.ts in
 * src/shared. All that rain does here is as in any other game, but by that.
 */

const HOUR = 60
/** A Monday, for which the inn has nothing planned of its own. */
const DAY = 3
const midnight = DAY * MINUTES_PER_DAY
const RAIN: Spell = {
  ...{ is: "rain", from: midnight + 9 * HOUR, full: midnight + 10 * HOUR },
  ...{ clearsFrom: midnight + 16 * HOUR, over: midnight + 17 * HOUR },
  ...{ strength: 0.8, seed: 3 },
}
const THUNDER: Spell = { ...RAIN, is: "thunderstorm", strength: 1 }
const with_ = (...spells: readonly Spell[]) => firstWeather(1, 9, spells)
const NOON = midnight + 12 * HOUR
const stepAt = (minute: number) => stepsIn(minute - CONFIG.startMinute, CONFIG)

const at = (minute: number, change: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: IN_LOBBY }, bob: { place: IN_HALLWAY } },
    {
      ...{ step: stepAt(minute), power: { back: 0 }, guests: [] },
      ...{ mice: { "room-3": "gone" }, ...NOBODY_COMES },
      ...change,
    },
  )
const rainAt = (minute: number, change: Partial<GameState>) =>
  rainIn(at(minute, change), stepAt(minute), CONFIG)

describe("the rain at the inn", () => {
  it("is as hard as everywhere else, and what the inn has planned isn't there", () => {
    expect(rainAt(NOON, { weather: with_(RAIN) })).toBe(RAIN.strength)
    const [planned] = CONFIG.weather
    const then = (planned.full + planned.clearsFrom) / 2
    expect(rainAt(then, {})).toBeGreaterThan(0)
    expect(rainAt(then, { weather: with_(RAIN) })).toBe(0)
  })

  it("is told of beforehand", () => {
    const weather = with_(THUNDER)
    expect(forecastFor(DAY, CONFIG, weather)).toBe("thunderstorm")
    expect(rainOn(DAY, CONFIG, weather)).toMatchObject({ from: THUNDER.from })
    for (const { from } of CONFIG.weather)
      expect(forecastFor(dayOf(from, CONFIG), CONFIG, weather)).toBeNull()
  })

  it("makes who comes in muddy, new or not, and who comes in later doesn't", () => {
    const wetAt = (minute: number) => {
      const [guest] = gameWith({ ann: { place: IN_LOBBY } }).guests
      const out: Guest = {
        ...{ ...guest, plan: "out", place: innWorld.wayOut!, wet: false },
        ...{ busyUntil: minute + 1, room: "room-1", checksOut: DAY + 2 },
        decided: DAY,
      }
      let state = at(minute, {
        ...{ weather: with_(RAIN), guests: [out] },
        keys: { ...at(minute).keys, "room-1": { kind: "guest", id: guest.id } },
        arrivals: { day: DAY, came: 0, due: [minute + 1] },
      })
      while (minutesOf(state) < minute + 3) state = tick(innWorld, state, {})
      return state.guests.map(({ wet }) => wet)
    }
    expect(wetAt(NOON)).toEqual([true, true])
    expect(wetAt(RAIN.over + 10)).toEqual([false, false])
  })
})

describe("a thunderstorm there", () => {
  const weather = with_(THUNDER)

  it("has its lightning by the steps that the inn has played", () => {
    const strikes = strikesFor(at(NOON, { weather }), stepAt(NOON), CONFIG)
    expect(strikes.length).toBeGreaterThan(5)
    for (const { step } of strikes) {
      const minute = minutesAt(step, CONFIG)
      expect(Number.isInteger(step)).toBe(true)
      expect(minute).toBeGreaterThanOrEqual(THUNDER.from)
      expect(minute).toBeLessThan(THUNDER.over)
    }
    expect(
      strikesFor(at(NOON, { weather: with_(RAIN) }), stepAt(NOON), CONFIG),
    ).toEqual([])
  })

  it("puts the power out once, and rain never does", () => {
    const outBy = (start: GameState, by: number) => {
      let state = start
      while (minutesOf(state) < by && !isPowerOut(state))
        state = tick(innWorld, state, {})
      return state
    }
    const begins = THUNDER.full - 5
    const out = outBy(at(begins, { weather }), THUNDER.clearsFrom)
    expect(isPowerOut(out)).toBe(true)
    const back = { ...out, power: { back: out.step } }
    const later = minutesOf(out) + 2 * HOUR
    expect(isPowerOut(outBy(back, later))).toBe(false)
    const wet = at(begins, { weather: with_(RAIN) })
    expect(isPowerOut(outBy(wet, later))).toBe(false)
  })
})

describe("what a day brings", () => {
  const event = (more: Partial<LaterEvent>): LaterEvent => ({
    ...{ id: "it", fromDay: 0, comes: { from: 600, to: 700 } },
    ...{ start: (_, state) => state, ...more },
  })
  const always = { ...CONFIG, troubles: { ...CONFIG.troubles, some: 100 } }
  const drawn = { random: 1, seen: [], due: [] }

  it("is nothing that needs it dry if it rains, and what needs rain only then", () => {
    const picked = (each: LaterEvent, ...spells: readonly Spell[]) =>
      pickEvents([each], DAY, drawn, always, with_(...spells)).due
    const dry = event({ dry: true })
    expect(picked(dry, RAIN)).toEqual([])
    expect(picked(dry)).toHaveLength(1)
    const wet = event({ comes: { inRain: { from: 30, to: 31 } } })
    expect(picked(wet)).toEqual([])
    expect(picked(wet, RAIN)).toEqual([{ id: "it", at: RAIN.from + 30 }])
  })
})

describe("a state with weather from a friend's window", () => {
  const checked = (change: object) => {
    const state = { ...at(NOON), ...change }
    return stateOf(JSON.parse(JSON.stringify(state)), innWorld)
  }

  it("is taken with it, and refused if that is wrong", () => {
    const weather = asked(4, "rain", NOON)
    expect(checked({ weather })).toMatchObject({ weather })
    expect(checked({ weather: { seed: "x" } })).toBeNull()
  })

  it("is saved with it", () => {
    const state = at(NOON, { weather: with_(RAIN) })
    expect(
      readSave(writeSave(state), (data) => stateOf(data, innWorld)),
    ).toMatchObject({
      state: { weather: state.weather },
    })
  })

  it("has a leaking roof only if that is in this rain", () => {
    const troubles = {
      ...at(NOON).troubles,
      ...{ day: DAY, due: [{ id: "roof-leaks", at: RAIN.from + 50 }] },
    }
    expect(checked({ troubles, weather: with_(RAIN) })).not.toBeNull()
    expect(checked({ troubles, weather: with_() })).toBeNull()
    expect(checked({ troubles })).toBeNull()
    expect(at(NOON).step).toBe(stepAt(NOON))
  })
})

describe("a storm that lasts all day", () => {
  it("is as hard everywhere else as at the inn, from its start to its end", () => {
    const begun = startStormIn(
      innWorld,
      at(midnight + 7 * HOUR, { weather: with_() }),
      CONFIG,
    )
    const { from, until } = begun.stormIn!
    const strengths = Array.from({ length: 40 }, (_, i) => {
      const now = from + ((until - from) * (i - 2)) / 36
      const inside = rainIn(begun, stepAt(now), CONFIG)
      expect(weatherAt(begun.weather!, now).strength).toBeCloseTo(inside)
      return inside
    })
    expect(Math.max(...strengths)).toBe(1)
    expect(strengths[0]).toBe(0)
    expect(strengths.at(-1)).toBe(0)
  })

  it("brings none to a game that has no weather but the inn's", () => {
    const begun = startStormIn(innWorld, at(midnight + 7 * HOUR), CONFIG)
    expect(begun.stormIn).not.toBeNull()
    expect(begun.weather).toBeUndefined()
  })
})
