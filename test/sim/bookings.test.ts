import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { CALLER } from "@/src/sim/booked"
import { stepBookings } from "@/src/sim/bookings"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { quietInn as world } from "../quietInn"
import {
  answered,
  evening,
  everyDay,
  lodger,
  rings,
  ROOMS,
  run,
  taken,
  when,
} from "./bookingCalls"
import { DAY, minutesOf } from "./saturday"

const { bookings: rules } = CONFIG
const isAsked = (state: GameState) =>
  (toldTo(world, state, "ann")?.choices.length ?? 0) > 0

describe("somebody who phones for a room for tomorrow", () => {
  it("rings the desk in the evening, once a day at most", () => {
    const start = evening()
    const ringing = when(start, rings)
    expect(ringing.phone.rings).toEqual({ by: CALLER, since: ringing.step })
    const minute = minutesOf(ringing) - DAY
    expect(minute).toBeGreaterThanOrEqual(rules.calls.from)
    expect(minute).toBeLessThan(rules.calls.to + 1)
    const over = when(ringing, (state) => !rings(state))
    expect(run(over, rings, { within: DAY / 2 })).toBeUndefined()
    expect(over.bookings.call).toBeUndefined()
    expect(over.bookings.kept).toBeUndefined()
  })

  it("doesn't on the first day, nor on every other", () => {
    expect(run(evening({ day: 0 }), rings)).toBeUndefined()
    const never = { ...CONFIG, bookings: { ...rules, percent: 0 } }
    expect(run(evening(), rings, { config: never })).toBeUndefined()
  })

  it("doesn't if no room can be kept for them", () => {
    const full = ROOMS.map((room) => lodger(room, 1, 2))
    expect(run(evening({ guests: full }), rings)).toBeUndefined()
    const closed = { ...evening(), closedRooms: ROOMS }
    expect(run(closed, rings)).toBeUndefined()
  })

  it("waits while a guest has the phone to their ear, as Edgar does", () => {
    const [mine, his] = ROOMS
    const caller = lodger(mine, 1, 2)
    const states = run(evening({ guests: [caller, lodger(his, 1, 2)] }), rings)!
    const free = states.at(-2)!
    const isRungIn = (state: GameState) =>
      stepBookings(world, { ...state, step: state.step + 1 }, everyDay()).phone
        .rings !== undefined
    expect(isRungIn(free)).toBe(true)
    const onCall = { by: caller.id, what: "towel", since: free.step } as const
    const guests = free.guests.map((guest) =>
      guest.id === caller.id ? guest : { ...guest, onCall },
    )
    expect(isRungIn({ ...free, guests })).toBe(false)
  })

  it("asks once somebody answers, and hears yes or no", () => {
    const state = when(taken(evening()), isAsked)
    const [{ talk }] = state.players
    expect(talk).toMatchObject({ guest: CALLER, line: "plannerAsks" })
    expect(toldTo(world, state, "ann")!.choices).toEqual([
      "keepRoom",
      "noRoomTomorrow",
    ])
  })

  it("is kept a room by a yes, one that nobody has, for the next day", () => {
    const [free, ...others] = ROOMS
    const guests = others.map((room) => lodger(room, 1, 1))
    const { bookings } = answered(evening({ guests }), "keepRoom")
    expect(bookings.kept).toMatchObject({ who: "planner", room: free })
    const comes = bookings.kept!.at - 2 * DAY
    expect(comes).toBeGreaterThanOrEqual(rules.comes.from)
    expect(comes).toBeLessThan(rules.comes.to)
    expect(bookings.call).toBeUndefined()
  })

  it("gets one whose guest leaves by then, if there is no other", () => {
    const [first, ...others] = ROOMS
    const guests = [
      lodger(first, 1, 1),
      ...others.map((room) => lodger(room, 1, 2)),
    ]
    const { bookings } = answered(evening({ guests }), "keepRoom")
    expect(bookings.kept?.room).toBe(first)
  })

  it("asks elsewhere after a no, and costs nothing", () => {
    const start = evening()
    const state = answered(start, "noRoomTomorrow")
    expect(state.bookings.kept).toBeUndefined()
    expect(run(state, rings, { within: DAY / 2 })).toBeUndefined()
    expect(state.payments).toEqual(start.payments)
  })

  it("hangs up if nobody says anything, or walks off", () => {
    const quiet = when(taken(evening()), ({ players: [{ talk }] }) => !talk)
    expect(quiet.bookings.kept).toBeUndefined()
    expect(quiet.bookings.call).toBeUndefined()
    const state = taken(evening())
    const [ann] = state.players
    const away = { ...ann, place: world.rooms.lobby.markers["front-door"] }
    const next = when(
      { ...state, players: [away] },
      ({ players: [{ talk }] }) => !talk,
    )
    expect(next.step).toBeLessThanOrEqual(state.step + 2)
    expect(next.bookings.call).toBeUndefined()
  })

  it("can only be told no once the room is gone", () => {
    const state = when(taken(evening()), isAsked)
    const { room } = state.bookings.call!
    const guests = [lodger(room!, 1, 2)]
    expect(toldTo(world, { ...state, guests }, "ann")!.choices).toEqual([
      "noRoomTomorrow",
    ])
  })

  it("lets the bookings be saved and sent all along", () => {
    const start = evening()
    const ringing = when(start, rings)
    const talks = taken(start)
    const kept = answered(start, "keepRoom")
    for (const state of [start, ringing, talks, kept]) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ok: true,
        state: { bookings: state.bookings, phone: state.phone },
      })
    }
  })

  it("isn't taken from outside if it doesn't fit", () => {
    const ringing = when(evening(), rings)
    const kept = answered(evening(), "keepRoom")
    const { bookings } = kept
    const withKept = (change: object) => ({
      ...kept,
      bookings: { ...bookings, kept: { ...bookings.kept!, ...change } },
    })
    const wrong: readonly unknown[] = [
      { ...ringing, bookings: { ...ringing.bookings, call: undefined } },
      { ...ringing, phone: { ...ringing.phone, rings: undefined } },
      withKept({ room: "lobby" }),
      withKept({ who: "nobody" }),
      withKept({ at: bookings.kept!.at + 2 * DAY }),
      withKept({ guest: "somebody" }),
      { ...kept, closedRooms: [bookings.kept!.room] },
    ]
    for (const state of wrong)
      expect(stateOf(JSON.parse(JSON.stringify(state)), world)).toBeNull()
  })

  it("draws from numbers of its own, so the rest of the game stays the same", () => {
    const never = { ...CONFIG, bookings: { ...rules, percent: 0 } }
    const isLate = (state: GameState) => minutesOf(state) >= DAY + 21 * 60
    const ends = [everyDay(), never].map((config) =>
      when(evening(), isLate, { config, within: DAY }),
    )
    expect(ends[0].random).toBe(ends[1].random)
    expect(ends[0].phone.random).toBe(ends[1].phone.random)
  })
})
