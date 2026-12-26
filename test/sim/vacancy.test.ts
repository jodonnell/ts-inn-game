import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepArrivals, stepBooked } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { bringEarly } from "@/src/sim/earlyGuest"
import { stepReservation } from "@/src/sim/reservation"
import { createGame, type GameState } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { bidderIn, DAY_OF_IT, holderIn, reservedDay } from "./reservedDay"
import { at, until } from "./saturday"

/*
 * The neon sign out front, which players can switch off: see vacancy.ts.
 */

const { comes } = CONFIG.arrivals
const off = (state: GameState): GameState => ({ ...state, noVacancy: true })

/** Friday, just before anybody can come, with nobody in the inn, and all still to come. */
const friday = (): GameState => ({
  ...at(createGame(world, { seed: 1, players: ["ann"] }), comes.from - 1),
  ...{ guests: [], mud: [] },
})
/** Once the first of them is due. */
const firstIsDue = (): GameState => {
  const state = friday()
  return at(state, state.arrivals.due[0] + 1)
}

describe("with the sign off", () => {
  it("nobody comes in to ask for a room, and with it on they do", () => {
    const start = firstIsDue()
    expect(stepArrivals(world, start, CONFIG).guests).toHaveLength(1)
    const { guests, arrivals } = stepArrivals(world, off(start), CONFIG)
    expect(guests).toEqual([])
    // They have gone by, and don't wait outside.
    expect(arrivals.due).toEqual(start.arrivals.due.slice(1))
    expect(arrivals.came).toBe(start.arrivals.came)
  })

  it("only those stay away who come by meanwhile", () => {
    const start = firstIsDue()
    const { arrivals } = stepArrivals(world, off(start), CONFIG)
    const later = at({ ...start, arrivals }, arrivals.due[0] + 1)
    expect(stepArrivals(world, later, CONFIG).guests).toHaveLength(1)
  })

  it("Friday is over without any of them, and the power fails as ever", () => {
    const states = until(world, off(friday()), ({ power }) => power !== null)
    expect(states.at(-1)!.power).not.toBeNull()
    expect(
      states.some(({ guests }) => guests.some(({ cameLater }) => cameLater)),
    ).toBe(false)
  })

  it("nobody comes far too early", () => {
    const morning = reservedDay({ minute: CONFIG.troubles.reservation.bidsAt })
    const free = { ...morning, troubles: { ...morning.troubles } }
    expect(bringEarly(world, free, CONFIG).guests).toHaveLength(1)
    expect(bringEarly(world, off(free), CONFIG)).toEqual(off(free))
  })

  it("who has reserved a room comes, and who would pay more for it doesn't", () => {
    const { bidsAt, comesAt } = CONFIG.troubles.reservation
    const cameAt = (minute: number, change = (state: GameState) => state) => {
      const before = change(reservedDay({ minute }))
      // The last step before that minute, for it to come in the next
      const start = { ...before, step: before.step - 1 }
      const states = [start, before].map((state) => ({
        ...state,
        ...stepReservation(world, state, CONFIG),
      }))
      return states.find(({ guests }) => guests.length > 0)
    }
    expect(bidderIn(cameAt(bidsAt)!)).toBeDefined()
    expect(cameAt(bidsAt, off)).toBeUndefined()
    expect(holderIn(cameAt(comesAt, off)!)).toBeDefined()
  })

  it("who has booked a room on the phone comes", () => {
    const minute = CONFIG.bookings.comes.from
    const state = off(reservedDay({ minute }))
    const kept = {
      ...{ who: CONFIG.bookings.who[0], room: "room-2" },
      at: DAY_OF_IT * MINUTES_PER_DAY + minute - 1,
    }
    const booked = { ...state, bookings: { ...state.bookings, kept } }
    expect(stepBooked(world, booked, CONFIG).guests).toHaveLength(1)
  })

  it("is part of a save, and of what is checked", () => {
    const state = off(friday())
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      state: { noVacancy: true },
    })
    const odd = { ...state, noVacancy: false }
    expect(stateOf(odd, world)).toBeNull()
  })
})
