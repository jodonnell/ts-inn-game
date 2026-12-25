import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepArrivals } from "@/src/sim/arrivals"
import { doorCardOf } from "@/src/render/doorCards"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isFull, keptRoomsOf, roomToOffer } from "@/src/sim/freeRooms"
import { interactionsOf } from "@/src/sim/interaction"
import { laterDay } from "@/src/sim/laterDay"
import { reserveRoom } from "@/src/sim/reservation"
import { isKept, isReserved } from "@/src/sim/reserved"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { stepTrouble, stepTroubles, withAsked } from "@/src/sim/troubles"
import { quietInn as world } from "../quietInn"
import { at, DAY, minutesOf } from "./saturday"
import { DAY_OF_IT, lodger, RESERVED, reservedDay, ROOMS } from "./reservedDay"

/** What E does right below the hook of the reserved room. */
const tapAtHook = (state: GameState) => {
  const { x, y, width, height } = world.guestRooms[RESERVED].keySlot
  const place = {
    x: x + width / 2,
    y: y + height + CONFIG.playerHalfSize + 1,
  }
  const [ann] = state.players
  const player = { ...ann, place }
  const there = { ...state, players: [player] }
  return interactionsOf(world, there, player, CONFIG).tap
}

const NONE = { random: 1, day: DAY_OF_IT, due: [], seen: [] }

describe("a reservation on a later day", () => {
  /** The rooms that are reserved in so many games, with these taken for days yet. */
  const reservedIn = (taken: readonly string[] = []) => {
    const guests = taken.map((room) => lodger(room, 1000))
    const start = { ...reservedDay(), guests, troubles: NONE }
    return Array.from({ length: 60 }, (_, random) => {
      const state = reserveRoom(world, { ...start, random }, CONFIG)
      return state.troubles.reservation?.room ?? null
    })
  }

  it("begins by its entry in the list, before anybody is up to give rooms", () => {
    const morning = reservedDay({ minute: CONFIG.newDay })
    const none = { ...morning, troubles: NONE }
    const asked = withAsked(none, "reservation", DAY_OF_IT, CONFIG)
    const [{ id, at: begins }] = asked.troubles.due
    expect(id).toBe("reservation")
    expect(begins - DAY_OF_IT * DAY).toBeLessThan(CONFIG.bedtime.wakeAt)
    const state = stepTrouble(world, at(asked, begins), CONFIG)
    expect(state.troubles.reservation).toBeDefined()
    expect(stateOf(state, world)).toBe(state)
  })

  it("is over with its day", () => {
    const next = at(reservedDay(), (DAY_OF_IT + 1) * DAY + CONFIG.newDay + 1)
    const { troubles } = stepTroubles(world, next, CONFIG)
    expect(troubles.reservation).toBeUndefined()
  })

  it("is for any room", () => {
    expect(new Set(reservedIn())).toEqual(new Set(ROOMS))
  })

  it("is for a room that is free by that evening, and never in a full inn", () => {
    const [free, ...taken] = ROOMS
    expect(new Set(reservedIn(taken))).toEqual(new Set([free]))
    expect(new Set(reservedIn(ROOMS))).toEqual(new Set([null]))
    const full = { ...reservedDay({ taken: ROOMS }), troubles: NONE }
    expect(reserveRoom(world, full, CONFIG)).toBe(full)
  })

  it("keeps the room from everybody else, and its key on its hook", () => {
    const state = reservedDay({
      taken: ROOMS.filter((room) => room !== RESERVED),
    })
    expect(isReserved(world, state, RESERVED)).toBe(true)
    expect(keptRoomsOf(world, state)).toEqual([RESERVED])
    expect(roomToOffer(world, state)).toBeNull()
    expect(isFull(world, state.guests, state)).toBe(true)
    expect(tapAtHook(state)).not.toMatchObject({ kind: "takeKey" })
    const other = { ...state, troubles: NONE }
    expect(roomToOffer(world, other)).toBe(RESERVED)
    expect(tapAtHook(other)).toEqual({ kind: "takeKey", room: RESERVED })
  })

  it("has a card on its door, once who had it before has gone", () => {
    const state = reservedDay()
    const cardIn = (now: GameState) => doorCardOf(world, now, RESERVED)
    expect(cardIn(state)).toBe("reserved")
    const { fixtures } = state
    const unmade = Object.fromEntries(
      Object.keys(fixtures).map((id) => [id, { done: false, work: 0 }]),
    )
    expect(cardIn({ ...state, fixtures: unmade })).toBe("reserved")
    expect(cardIn(reservedDay({ taken: [RESERVED] }))).toBe("do not disturb")
    expect(cardIn(reservedDay({ sold: true }))).toBeNull()
  })

  it("has nobody else come for the room on that day", () => {
    const day = DAY_OF_IT
    const morning = {
      ...reservedDay({ minute: CONFIG.newDay }),
      troubles: NONE,
    }
    const planned = { ...morning, arrivals: { day: 0, came: 0, due: [] } }
    const { arrivals } = stepArrivals(world, planned, CONFIG)
    const come = (state: GameState) => state.arrivals.due.length
    const before = { ...morning, arrivals }
    expect(arrivals.day).toBe(day)
    expect(come(reserveRoom(world, before, CONFIG))).toBe(come(before) - 1)
  })

  it("is kept by a save, in a room that there is", () => {
    const fine = reservedDay()
    expect(stateOf(fine, world)).toBe(fine)
    const read = readSave(writeSave(fine))
    expect(read).toMatchObject({ ok: true, state: { troubles: fine.troubles } })
    const nowhere = { ...fine.troubles, reservation: { room: "attic" } }
    expect(stateOf({ ...fine, troubles: nowhere }, world)).toBeNull()
  })
})

it("can be tried out from an hour before somebody offers more", () => {
  const { bidsAt } = CONFIG.troubles.reservation
  let state = laterDay(world, {
    ...{ seed: 1, players: ["ann"], event: "reservation" },
  })
  const { room } = state.troubles.reservation!
  expect(isKept(state, room)).toBe(true)
  const comes = todayOf(state, CONFIG) * DAY + bidsAt
  expect(minutesOf(state)).toBeLessThan(comes - 30)
  expect(minutesOf(state)).toBeGreaterThan(comes - 90)
  while (minutesOf(state) < comes + 1) state = tick(world, state, {})
  expect(state.guests.some(({ bids }) => bids === room)).toBe(true)
})
