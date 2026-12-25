import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { startClocks } from "@/src/sim/clocksBack"
import { MINUTES_PER_DAY, dayOf } from "@/src/sim/clock"
import { isNight } from "@/src/sim/bedtime"
import { wantsCoffee } from "@/src/sim/coffee"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { hasToGetUp, withDayPlanned } from "@/src/sim/outings"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { dyingForOne } from "./coffeeTime"
import { guestIn, morning } from "./downstairs"
import { at, DAY, fridayNight, minutesOf, until } from "./saturday"
import { asleepSince } from "./tired"

const { clocks } = CONFIG.troubles
/** A full inn that sleeps, on the morning after the clocks went back. */
const nightOf = (seed: number): GameState => {
  const night = at(fridayNight(world, { seed }), DAY + CONFIG.newDay + 1)
  return startClocks(world, night)
}
const isOff = ({ hourOff }: Guest) => hourOff !== undefined

describe("the night on which the clocks go back", () => {
  it("leaves half of the guests an hour early, drawn once", () => {
    const start = nightOf(1)
    const { guests } = start
    expect(guests.filter(isOff)).toHaveLength(Math.ceil(guests.length / 2))
    expect(nightOf(1)).toEqual(start)
    const drawn = [1, 2, 3, 4, 5].map((seed) =>
      nightOf(seed).guests.map(isOff).join(),
    )
    expect(new Set(drawn).size).toBeGreaterThan(1)
  })

  it("is kept by a save", () => {
    const state = nightOf(1)
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state), { world })
    if (!read.ok) throw new Error(read.problem)
    expect(read.state.guests.map(({ hourOff }) => hourOff)).toEqual(
      state.guests.map(({ hourOff }) => hourOff),
    )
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

describe("a game that begins on such a morning", () => {
  const begun = laterDay(world, {
    ...{ seed: 11, players: ["ann", "bob"], event: "clocks", day: 3 },
  })

  it("does so as players get up, with some guests an hour early", () => {
    expect(begun.players.map(({ id }) => id)).toEqual(["ann", "bob"])
    expect(isNight(begun)).toBe(false)
    const { day } = begun.troubles
    expect(minutesOf(begun) - day * DAY).toBeCloseTo(CONFIG.bedtime.wakeAt, -1)
    const early = begun.guests.filter(isOff)
    expect(early.length).toBeGreaterThan(1)
    expect(begun.guests.length).toBeGreaterThan(early.length)
    expect(stateOf(begun, world)).toBe(begun)
  })

  it("has some of them come out before there is coffee", () => {
    const opens = begun.troubles.day * DAY + CONFIG.coffee.from
    const states = until(
      world,
      begun,
      ({ guests }) => guests.some(({ hourOff }) => hourOff === "about"),
      { latest: opens },
    )
    expect(minutesOf(states.at(-1)!)).toBeLessThan(opens)
  })
})
