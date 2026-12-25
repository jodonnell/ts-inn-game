import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stepArrivals } from "@/src/sim/arrivals"
import { doorCardOf } from "@/src/render/doorCards"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isFull, keptRoomsOf, roomToOffer } from "@/src/sim/freeRooms"
import { interactionsOf } from "@/src/sim/interaction"
import { isReserved } from "@/src/sim/reserved"
import type { GameState } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { quietInn as world } from "../quietInn"
import { at, DAY } from "./saturday"
import { DAY_OF_IT, lodger, RESERVED, reservedDay, ROOMS } from "./reservedDay"

const { reservation: rules, fromDay } = CONFIG.troubles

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

describe("a reservation on a later day", () => {
  /** What is drawn on so many days, with these rooms taken for all of them. */
  const drawn = (taken: readonly string[] = []) => {
    const start = reservedDay()
    const guests = taken.map((room) => lodger(room, 1000))
    let state: GameState = {
      ...{ ...start, guests },
      troubles: { random: 7, day: -1 },
    }
    return Array.from({ length: 300 }, (_, i) => {
      const morning = at(state, (fromDay + i) * DAY + CONFIG.newDay + 1)
      state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
      return state
    })
  }

  it("is there on some of the days on which nothing else goes wrong", () => {
    const days = drawn()
    const with_ = days.filter(({ troubles }) => troubles.reservation)
    const share = (100 * with_.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { troubles } of with_) {
      expect(troubles.rain).toBeUndefined()
      expect(troubles.mouseAt).toBeUndefined()
    }
    const rooms = with_.map(({ troubles }) => troubles.reservation!.room)
    expect(new Set(rooms)).toEqual(new Set(ROOMS))
  })

  it("is for a room that is free by that evening, and never in a full inn", () => {
    const [free, ...taken] = ROOMS
    const rooms = drawn(taken).flatMap(
      ({ troubles }) => troubles.reservation?.room ?? [],
    )
    expect(new Set(rooms)).toEqual(new Set([free]))
    expect(drawn(ROOMS).some(({ troubles }) => troubles.reservation)).toBe(
      false,
    )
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
    const other = { ...state, troubles: { random: 1, day: DAY_OF_IT } }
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
    const start = reservedDay({ minute: CONFIG.newDay })
    const count = (state: GameState) => {
      const morning = { ...state, arrivals: { day: 0, came: 0, due: [] } }
      return stepArrivals(world, morning, CONFIG).arrivals.due.length
    }
    const none = { ...start, troubles: { random: 1, day: DAY_OF_IT } }
    expect(count(start)).toBe(count(none) - 1)
  })

  it("is kept by a save, in a room that there is", () => {
    const fine = reservedDay()
    expect(stateOf(fine, world)).toBe(fine)
    const read = readSave(writeSave(fine))
    expect(read).toMatchObject({ ok: true, state: { troubles: fine.troubles } })
    const { troubles } = fine
    const rain = { from: DAY_OF_IT * DAY + 600, until: DAY_OF_IT * DAY + 900 }
    for (const wrong of [
      { ...troubles, reservation: { room: "attic" } },
      { ...troubles, rain },
    ])
      expect(stateOf({ ...fine, troubles: wrong }, world)).toBeNull()
  })
})
