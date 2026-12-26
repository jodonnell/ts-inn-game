import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { ordersIn } from "@/src/sim/breakfast"
import { isExpecting } from "@/src/sim/intruding"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import {
  EATER,
  eaterIn,
  evening,
  EVENING,
  HUNGRY,
  inn,
  MORNING,
  ROOMS,
  sleepy,
  step,
  waiting,
} from "./breakfastTime"
import { DAY, HOUR, minutesOf } from "./saturday"
import { guestOf, withGuest } from "./states"

/*
 * Breakfast, which guests order as they go to bed: see breakfast.ts.
 */

const { breakfast } = CONFIG
const orderedIn = ({ guests }: GameState) =>
  guests.flatMap((guest) => guest.breakfast ?? [])
/** Until so many minutes since the first midnight. */
const playTo = (start: GameState, minutes: number, config = HUNGRY) => {
  let state = start
  while (minutesOf(state) < minutes) state = step(state, {}, config)
  return state
}

describe("ordering breakfast", () => {
  it("is done as they go to bed, for the next morning", () => {
    const orders = orderedIn(step(evening()))
    expect(orders).toHaveLength(ROOMS.length)
    const { from, to } = breakfast.by
    for (const { by } of orders) {
      expect(by).toBeGreaterThanOrEqual(MORNING * DAY + from)
      expect(by).toBeLessThan(MORNING * DAY + to)
      expect(by % breakfast.every).toBe(0)
    }
  })

  it("isn't before the kitchen is open, nor in an inn without one", () => {
    const start = evening()
    const none = { ...start, innOwns: [], kitchen: null }
    expect(orderedIn(step(none))).toEqual([])
    const tomorrow = { ...start, kitchen: { opensOn: MORNING } }
    expect(orderedIn(step(tomorrow))).toEqual([])
  })

  it("comes to toast, eggs and both, and to nothing for some", () => {
    // Each goes to bed at another time, which is as good as by chance.
    const seen = new Set<string>()
    for (let i = 0; i < 60; i += 1) {
      const start = evening()
      const later = { ...start, step: start.step + i }
      for (const { breakfast } of step(later, {}, CONFIG).guests)
        seen.add(String(breakfast?.what ?? "nothing"))
    }
    expect(seen).toEqual(new Set(["toast", "eggs", "toast,eggs", "nothing"]))
  })

  it("isn't done for a nap by day, or by who comes home from a party", () => {
    const noon = EVENING * DAY + 12 * HOUR
    expect(orderedIn(step(inn(noon, sleepy(noon))))).toEqual([])
    const late = (EVENING + 1) * DAY + 2 * HOUR
    const party = { purpose: "party", hungover: true } as const
    const home = inn(late, { ...sleepy(late), decided: EVENING, ...party })
    expect(orderedIn(step(home))).toEqual([])
  })

  it("is for early enough by who has to go to work", () => {
    // From Sunday to Monday
    for (let i = 0; i < 20; i += 1) {
      const start = evening({ purpose: "work" })
      const orders = orderedIn(step({ ...start, step: start.step + i }))
      expect(orders).toHaveLength(ROOMS.length)
      for (const { by } of orders)
        expect(by).toBeLessThan(MORNING * DAY + breakfast.byForWork)
    }
  })

  it("is done once a night, however often they are woken", () => {
    const ordered = step(evening())
    const before = eaterIn(ordered).breakfast
    const woken = withGuest(ordered, EATER, { doing: { upset: 0 }, woken: 1 })
    let state = step(woken)
    for (let i = 0; i < 400; i += 1) state = step(state)
    expect(eaterIn(state).breakfast).toEqual(before)
  })

  it("is listed by when it is due", () => {
    const [first, second] = [8 * HOUR, 9 * HOUR].map((at) => MORNING * DAY + at)
    const state = withGuest(
      waiting({ what: "both", by: second }, MORNING * DAY + 7 * HOUR),
      "sleeper-room-3-1",
      { breakfast: { what: "toast", by: first } },
    )
    expect(ordersIn(state)).toEqual([
      { guest: "sleeper-room-3-1", room: "room-3", what: "toast", by: first },
      { guest: EATER, room: "room-2", what: "both", by: second },
    ])
  })
})

describe("waiting for breakfast", () => {
  const BY = MORNING * DAY + 8 * HOUR
  const order = { what: "both", by: BY } as const

  it("gets them up in time for it, however tired", () => {
    const ordered = step(evening())
    const { by } = eaterIn(ordered).breakfast!
    const before = playTo(ordered, by - breakfast.wakesBefore - 5)
    const after = playTo(before, by - breakfast.wakesBefore + 5)
    // Two hours of sleep more or less would do by themselves.
    expect(eaterIn(after)).toMatchObject({ plan: "stay", doing: "reading" })
    expect(eaterIn(after).abed).toBeUndefined()
    expect(eaterIn(after).breakfast).toEqual({
      ...eaterIn(ordered).breakfast,
    })
  })

  it("leaves them their alarm for a later day", () => {
    const alarm = 8 * DAY + 7 * HOUR
    const ordered = step(evening({ alarm }))
    const { by } = eaterIn(ordered).breakfast!
    expect(eaterIn(playTo(ordered, by)).alarm).toBe(alarm)
  })

  const WANTS_OUT = {
    ...HUNGRY,
    restless: { ...HUNGRY.restless, goFrom: 0 },
  }
  it.each<{ why: string; change?: Partial<Guest>; config?: Config }>([
    { why: "for the day", change: { outing: { at: BY - 30, lasts: 300 } } },
    {
      why: "to check out",
      change: { checksOut: MORNING, checkOutAt: BY - 30 },
    },
    { why: "for a walk", config: WANTS_OUT },
  ])(
    "keeps them from going $why until they give up on it",
    ({ change = {}, config = HUNGRY }) => {
      const start = withGuest(waiting(order, BY - 40), EATER, change)
      const guests = start.guests.map(({ walked: _, ...guest }) => {
        void _
        return guest
      })
      const gone = BY + breakfast.givesUpAfter
      let state: GameState = { ...start, guests }
      while (minutesOf(state) < gone - 1) {
        state = step(state, {}, config)
        expect(eaterIn(state).plan).toBe("stay")
        expect(eaterIn(state).breakfast).toEqual(order)
      }
      state = playTo(state, gone + 1, config)
      expect(eaterIn(state).breakfast).toBeUndefined()
      while (eaterIn(state).plan === "stay") {
        expect(minutesOf(state)).toBeLessThan(gone + 6 * HOUR)
        state = step(state, {}, config)
      }
    },
  )

  it("has them expect somebody, whom they don't mind", () => {
    const { hallwayEntrance } = world.guestRooms["room-2"]
    const start = waiting(order, BY - 40)
    const before = {
      ...start,
      players: [{ id: "ann", place: hallwayEntrance }],
    }
    expect(isExpecting(before, eaterIn(before))).toBe(true)
    const asleep = withGuest(before, EATER, { abed: true })
    expect(isExpecting(asleep, eaterIn(asleep))).toBe(false)
  })
})

describe("an order in a state", () => {
  const NOW = MORNING * DAY + 7 * HOUR
  const order = { what: "eggs", by: NOW + HOUR } as const
  const state = waiting(order, NOW)

  it("is saved and read back", () => {
    const read = readSave(writeSave(state))
    expect(read).toMatchObject({ ok: true })
    expect(read.ok && eaterIn(read.state).breakfast).toEqual(order)
  })

  it("goes with the kitchen, the time and who has a room to eat in", () => {
    expect(stateOf(state, world)).toBe(state)
    const wrong: Partial<GameState>[] = [
      { kitchen: null, innOwns: [] },
      withGuest(state, EATER, { breakfast: { what: "eggs", by: 0 } }),
      withGuest(state, EATER, { breakfast: { what: "eggs", by: 9 * DAY } }),
      withGuest(state, EATER, { room: null }),
    ]
    for (const change of wrong)
      expect(stateOf({ ...state, ...change }, world)).toBeNull()
    expect(guestOf(state, EATER).breakfast).toEqual(order)
  })
})
