import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepArrivals, stepBooked } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { type GameState, type Guest } from "@/src/sim/state"
import { startTalk, toldTo } from "@/src/sim/talking"
import { quietInn as world } from "../quietInn"
import { DAY_OF_IT, quietDay } from "./quietDay"
import { at, until } from "./saturday"
import { createGame } from "@/src/sim/createGame"
import { tick } from "@/src/sim/tick"

/*
 * The neon sign out front, which players can switch off: see vacancy.ts.
 */

const { comes } = CONFIG.arrivals
/** Whether who comes by with the sign off is desperate enough to come in: all are, or none. */
const desperate = (desperatePercent: number): Config => ({
  ...CONFIG,
  arrivals: { ...CONFIG.arrivals, desperatePercent },
})
const NONE = desperate(0)
const off = (state: GameState): GameState => ({ ...state, noVacancy: true })

/** Friday, just before anybody can come, with nobody in the inn, and all still to come. */
const friday = (): GameState => ({
  ...at(
    tick(world, createGame(world, { seed: 1, players: ["ann"] }), {}),
    comes.from - 1,
  ),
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
    const { guests, arrivals } = stepArrivals(world, off(start), NONE)
    expect(guests).toEqual([])
    // They have gone by, and don't wait outside.
    expect(arrivals.due).toEqual(start.arrivals.due.slice(1))
    expect(arrivals.came).toBe(start.arrivals.came)
  })

  it("only those stay away who come by meanwhile", () => {
    const start = firstIsDue()
    const { arrivals } = stepArrivals(world, off(start), NONE)
    const later = at({ ...start, arrivals }, arrivals.due[0] + 1)
    expect(stepArrivals(world, later, CONFIG).guests).toHaveLength(1)
  })

  it("somebody desperate comes in all the same, now and then", () => {
    const start = off(firstIsDue())
    const came = Array.from({ length: 300 }, (_, random) => {
      const { guests } = stepArrivals(world, { ...start, random }, CONFIG)
      return guests.length
    }).filter((count) => count > 0).length
    expect(came).toBeGreaterThan(0)
    expect(came).toBeLessThan(300 / 4)
  })

  it("the desperate say that they know, and can have a room like others", () => {
    const start = off(firstIsDue())
    const next = { ...start, ...stepArrivals(world, start, desperate(100)) }
    const [guest] = next.guests
    expect(guest.desperate).toBe(true)
    expect(stateOf(next, world)).toBe(next)
    const { place, ...others } = JSON.parse(
      JSON.stringify(readSave(writeSave(next), { world })),
    ).state.guests[0] as Guest
    expect({ ...others, place }).toEqual(guest)
    const atDesk: Guest = { ...guest, plan: "wait", place: world.desk }
    const state = { ...next, guests: [atDesk] }
    const talks = startTalk(state, "ann", guest.id, 0, CONFIG)
    const { line, choices } = toldTo(world, talks, "ann")!
    expect(line).toBe("begsForRoom")
    expect(choices).toContain("noRoomTonight")
    // Nobody else speaks of the sign.
    const { desperate: _, ...calm } = atDesk
    void _
    const other = { ...next, guests: [calm] }
    const asks = startTalk(other, "ann", guest.id, 0, CONFIG)
    expect(toldTo(world, asks, "ann")!.line).not.toBe("begsForRoom")
  })

  it("the day is over without any others", () => {
    const start = friday()
    const evening = Math.max(...start.arrivals.due) + 1
    const isOver = (state: GameState) => timeOf(state, CONFIG) > evening
    const states = until(world, off(start), isOver)
    expect(states.at(-1)!.arrivals.due).toEqual([])
    expect(
      states.some(({ guests }) =>
        guests.some((each) => !each.wasHere && !each.desperate),
      ),
    ).toBe(false)
  })

  it("who has booked a room on the phone comes", () => {
    const minute = CONFIG.bookings.comes.from
    const state = off(quietDay({ minute }))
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
