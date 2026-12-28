import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { payBill } from "@/src/sim/checkingOut"
import { paysInKind } from "@/src/sim/offers"
import { isReadyToGive, isTaken } from "@/src/sim/freeRooms"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, roomAt } from "@/src/sim/world"
import { after, pressing, until, withAt } from "./days"

/* Two groups who both want a room, and won't sleep under one roof. */

const press = { ann: pressing }
const lobby = roomAt(innWorld, innWorld.desk)
const groupsOf = (state: WholeState) => state.town?.events?.twoGroups
const come = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "two-groups" }),
  (state) => groupsOf(state) !== undefined,
)
const ask = until(come, (state) => groupsOf(state)!.does === "ask")
const [one, other] = groupsOf(ask)!.ones
const roomsReady = (state: WholeState) =>
  Object.keys(innWorld.guestRooms).filter((room) =>
    isReadyToGive(innWorld, state, room),
  )
const hearOut = (state: WholeState): WholeState => {
  let now = after(state, 1, press)
  while (now.town!.events?.talks?.ann) now = after(now, 1, press)
  return now
}
const given = hearOut(withAt(ask, one.place))

describe("two groups at once", () => {
  it("come in together, stand apart, and offer something each", () => {
    expect(stateOf(come, innWorld)).not.toBeNull()
    for (const { place } of [one, other])
      expect(findRoom(innWorld, place)).toBe(lobby)
    expect(one.offers).not.toBe(other.offers)
    expect(one.look).not.toBe(other.look)
    const seen = withHousemates(innWorld, ask).guests.map(({ id }) => id)
    expect(seen).toEqual(expect.arrayContaining([one.id, other.id]))
    expect(stateOf(ask, innWorld)).not.toBeNull()
  })

  it("has the nearer of the two talk to who stands between them", () => {
    const between = (share: number) => ({
      x: Math.round(one.place.x + (other.place.x - one.place.x) * share),
      y: Math.round(one.place.y + (other.place.y - one.place.y) * share),
    })
    const heardAt = (share: number) =>
      after(withAt(ask, between(share)), 1, press).town!.events!.talks!.ann.who
    expect(heardAt(0.45)).toBe(one.id)
    expect(heardAt(0.55)).toBe(other.id)
  })

  it("gives nobody the room if one walks off before the end", () => {
    const talks = after(withAt(ask, one.place), 1, press)
    expect(talks.town!.events!.talks!.ann.who).toBe(one.id)
    const off = after(withAt(talks, innWorld.wayOut!), 2)
    expect(groupsOf(off)!.does).toBe("ask")
    expect(roomsReady(off)).toEqual(roomsReady(ask))
  })

  it("has who is heard out move in, and what they offered among the stores", () => {
    expect(innHas(given.town!, one.offers)).toBe(
      innHas(ask.town!, one.offers) + 1,
    )
    expect(innHas(given.town!, other.offers)).toBe(
      innHas(ask.town!, other.offers),
    )
    const guest = given.guests.find(
      ({ look, room }) => look === one.look && room,
    )
    expect(guest).toBeDefined()
    expect(given.keys[guest!.room!]).toEqual({ kind: "guest", id: guest!.id })
    expect(isTaken(given.guests, guest!.room)).toBe(true)
    expect(stateOf(given, innWorld)).not.toBeNull()
    const upThere = until(
      given,
      ({ guests }) =>
        guests.find(({ id }) => id === guest!.id)?.plan === "stay",
    )
    expect(stateOf(upThere, innWorld)).not.toBeNull()
  })

  it("asks nothing more of who moves in: what they gave is for a night", () => {
    const { step } = given
    const guest = given.guests.find(
      ({ look, room }) => look === one.look && room,
    )!
    expect(paysInKind(guest)).toBe(true)
    expect(guest.checksOut).toBe(guest.cameOn + 1)
    const leaves = {
      ...given,
      guests: given.guests.map((each) =>
        each === guest ? { ...each, plan: "checkOut" as const } : each,
      ),
    }
    const paid = payBill(leaves, guest.id, null, step, TOWN_CONFIG)
    const of = paid.payments.find((each) => each.guest === guest.id)
    expect(of?.amount ?? 0).toBe(0)
  })

  it("has the others go with a word, for good", () => {
    expect(groupsOf(given)!.ones.map(({ id }) => id)).toEqual([other.id])
    expect(groupsOf(given)!.does).toBe("goes")
    const gone = until(given, (state) => groupsOf(state) === undefined)
    expect(gone.guests.some(({ look }) => look === other.look)).toBe(false)
  })

  it("has both go after a while if nobody decides", () => {
    const tired = until(ask, (state) => groupsOf(state)?.does === "goes")
    expect(groupsOf(tired)!.ones).toHaveLength(2)
    expect(tired.town!.events!.note!.id).toBe("bedsBothGo")
    const gone = until(tired, (state) => groupsOf(state) === undefined)
    // Somebody else may have come in by then.
    const lodgers = (state: WholeState) =>
      state.guests.filter(({ room }) => room !== null)
    expect(lodgers(gone)).toHaveLength(lodgers(ask).length)
  })

  it("has both go once no room is left", () => {
    const [guest] = ask.guests
    const full = {
      ...ask,
      guests: Object.keys(innWorld.guestRooms).map((room, i) => ({
        ...guest,
        ...{ room, id: `full-${i}` },
      })),
    }
    expect(groupsOf(after(full, 1))!.does).toBe("goes")
  })
})
