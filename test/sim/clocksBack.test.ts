import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, dayOf } from "@/src/sim/clock"
import { wantsCoffee } from "@/src/sim/coffee"
import { CONFIG, type Config } from "@/src/sim/config"
import { hasToGetUp, withDayPlanned } from "@/src/sim/outings"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { dyingForOne } from "./coffeeTime"
import { guestIn, morning } from "./downstairs"
import { at, DAY, fridayNight, HOUR, minutesOf, until } from "./saturday"
import { asleepSince } from "./tired"

const { clocks } = CONFIG.troubles
/** The clocks go back on every day, from the first after the opening on. */
const ALWAYS: Config = {
  ...CONFIG,
  troubles: {
    ...{ ...CONFIG.troubles, fromDay: 1 },
    rain: { ...CONFIG.troubles.rain, percent: 0 },
    mouse: { ...CONFIG.troubles.mouse, percent: 0 },
    clocks: { ...clocks, percent: 100 },
  },
}
/** A full inn that sleeps, on the morning after the clocks went back. */
const nightOf = (seed: number): GameState => {
  const night = at(fridayNight(world, { seed }), DAY + CONFIG.newDay + 1)
  return { ...night, ...stepTroubles(world, night, ALWAYS) }
}
const isOff = ({ hourOff }: Guest) => hourOff !== undefined

describe("the night on which the clocks go back", () => {
  it("leaves half of the guests an hour early, drawn once", () => {
    const start = nightOf(1)
    const { guests, troubles } = start
    expect(troubles).toMatchObject({ day: 1, clocksBack: true })
    expect(guests.filter(isOff)).toHaveLength(Math.ceil(guests.length / 2))
    expect(nightOf(1)).toEqual(start)
    const later = at(start, DAY + 12 * HOUR)
    expect(stepTroubles(world, later, ALWAYS).guests).toBe(guests)
    const drawn = [1, 2, 3, 4, 5].map((seed) =>
      nightOf(seed).guests.map(isOff).join(),
    )
    expect(new Set(drawn).size).toBeGreaterThan(1)
  })

  it("comes on a few days, on which nothing else goes wrong", () => {
    const { rain, mouse } = CONFIG.troubles
    expect(rain.percent + mouse.percent + clocks.percent).toBeLessThan(75)
    const state = fridayNight(world)
    const days = Array.from({ length: 300 }, (_, i) => i + 2)
    let { troubles } = state
    const drawn = days.map((day) => {
      const night = at({ ...state, troubles }, day * DAY + CONFIG.newDay + 1)
      ;({ troubles } = stepTroubles(world, night, CONFIG))
      return troubles
    })
    const back = drawn.filter(({ clocksBack }) => clocksBack)
    const share = (100 * back.length) / days.length
    expect(share).toBeGreaterThan(clocks.percent * 0.5)
    expect(share).toBeLessThan(clocks.percent * 1.5)
    for (const { rain, mouseAt } of back)
      expect([rain, mouseAt]).toEqual([undefined, undefined])
  })

  it("is kept by a save, and never comes with rain or the mouse", () => {
    const state = nightOf(1)
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    if (!read.ok) throw new Error(read.problem)
    expect(read.state.troubles).toEqual(state.troubles)
    expect(read.state.guests.map(({ hourOff }) => hourOff)).toEqual(
      state.guests.map(({ hourOff }) => hourOff),
    )
    const mouseAt = DAY + 12 * HOUR
    const both = { ...state, troubles: { ...state.troubles, mouseAt } }
    expect(stateOf(both, world)).toBeNull()
  })
})

describe("a guest who is an hour early", () => {
  // A Monday
  const day = 3
  const off = { hourOff: "unseen" } as const
  const guestAt = (minutes: number, change: Partial<Guest>) =>
    guestIn(morning({ minutes, change: { decided: day - 1, ...change } }))

  it("comes for a coffee an hour sooner", () => {
    const from = day * MINUTES_PER_DAY + CONFIG.coffee.from
    const wants = (minutes: number, change: Partial<Guest>) =>
      wantsCoffee(
        world,
        guestAt(minutes, { ...dyingForOne(minutes), ...change }),
        ...([minutes, CONFIG] as const),
      )
    expect(wants(from - 1, {})).toBe(false)
    expect(wants(from - 1, off)).toBe(true)
    expect(wants(from - clocks.minutes, off)).toBe(true)
    expect(wants(from - clocks.minutes - 1, off)).toBe(false)
  })

  it("gets up for work an hour sooner", () => {
    const wakesAt = (change: Partial<Guest>) => {
      const midnight = day * MINUTES_PER_DAY
      const asleep = { ...asleepSince(midnight), purpose: "work" } as const
      const guest = guestAt(midnight, { ...asleep, ...change })
      for (let now = midnight + CONFIG.newDay; ; now += 1)
        if (hasToGetUp(world, guest, now, CONFIG)) return now
    }
    expect(wakesAt(off)).toBe(wakesAt({}) - clocks.minutes)
  })

  it.each(["work", "vacation"] as const)(
    "goes out for %s an hour sooner, and is back as much sooner",
    (purpose) => {
      const now = day * MINUTES_PER_DAY + CONFIG.newDay
      const outing = (change: Partial<Guest>) =>
        withDayPlanned(
          ...([world, guestAt(now, { purpose, ...change }), now] as const),
          ...([CONFIG, 7] as const),
        ).guest.outing!
      const usual = outing({})
      expect(outing(off)).toEqual({ ...usual, at: usual.at - clocks.minutes })
    },
  )

  it("checks out an hour sooner than others may", () => {
    const { from, to } = CONFIG.checkOut
    const seeds = [1, 2, 3]
    const drawn = seeds.flatMap((seed) => {
      const states = until(world, nightOf(seed), (state) =>
        state.guests.every(
          ({ checksOut, checkOutAt }) =>
            checksOut > dayOf(minutesOf(state), CONFIG) ||
            checkOutAt !== undefined,
        ),
      )
      for (const state of states.filter((_, i) => i % 50 === 0))
        expect(stateOf(state, world)).toBe(state)
      const { guests } = states[0]
      return states.at(-1)!.guests.flatMap(({ id, checkOutAt }) => {
        const wasOff = isOff(guests.find((each) => each.id === id)!)
        return checkOutAt === undefined
          ? []
          : [{ wasOff, minute: checkOutAt - DAY }]
      })
    })
    expect(new Set(drawn.map(({ wasOff }) => wasOff)).size).toBe(2)
    for (const { wasOff, minute } of drawn) {
      const early = wasOff ? clocks.minutes : 0
      expect(minute).toBeGreaterThanOrEqual(from - early)
      expect(minute).toBeLessThan(to - early)
    }
  })
})
