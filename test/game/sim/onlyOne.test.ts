import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { ONLY_ONE } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { withHousemates, withRoomFor } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, roomAt } from "@/src/sim/world"
import {
  after,
  atTime,
  emptied,
  hearingOut,
  until,
  withAt,
  withTown,
} from "./days"

/* Somebody pays a lot for nobody else to get a room that day. */

const visitOf = (state: WholeState) => state.town?.events?.visit
const promiseOf = (state: WholeState) => state.town?.events?.onlyOne
const asks = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "only-one" }),
  (state) => visitOf(state)?.does === "asks",
)
const [{ id: who, place: at }] = visitOf(asks)!.ones
const given = hearingOut(withAt(asks, at))
const guestOf = (state: WholeState) =>
  state.guests.find(({ id }) => id === promiseOf(given)!.guest)

describe("who can't stand others", () => {
  it("stands in the lobby, and is seen there", () => {
    expect(findRoom(innWorld, at)).toBe(roomAt(innWorld, innWorld.desk))
    const seen = withHousemates(innWorld, asks).guests.map(({ id }) => id)
    expect(seen).toContain(who)
    expect(stateOf(asks, innWorld)).not.toBeNull()
  })

  it("moves in if one agrees, and pays nothing yet", () => {
    expect(visitOf(given)).toBeUndefined()
    expect(guestOf(given)?.room).toBeTruthy()
    expect(moneyOf(given)).toBe(moneyOf(asks))
    expect(stateOf(given, innWorld)).not.toBeNull()
  })

  it("goes if one walks off for good, after some hours", () => {
    const steps = (ONLY_ONE.waits * CONFIG.stepsPerDay) / MINUTES_PER_DAY
    const tired = after({ ...asks, step: asks.step + steps }, 1)
    expect(visitOf(tired)?.does).toBe("goes")
    const gone = until(tired, (state) => !visitOf(state))
    expect(promiseOf(gone)).toBeUndefined()
    expect(moneyOf(gone)).toBe(moneyOf(asks))
  })

  it("minds, and pays nothing, as soon as somebody else gets a room", () => {
    const [first] = given.guests
    const more = { ...first, id: "somebody-else" }
    const broken = after({ ...given, guests: [...given.guests, more] }, 1)
    expect(promiseOf(broken)).toBeUndefined()
    expect(moneyOf(broken)).toBe(moneyOf(asks))
    expect(guestOf(broken)?.unsettled).toBe(true)
    expect(
      stateOf({ ...broken, guests: given.guests }, innWorld),
    ).not.toBeNull()
  })

  it("minds just as much if it is somebody who has come to live here", () => {
    const { room } = given.guests.find(
      ({ id, room: theirs }) => theirs !== null && id !== guestOf(given)!.id,
    )!
    const baker = { since: 0, place: innWorld.desk, thanked: [] }
    const home = withTown(emptied(given, room!), { residents: { baker } })
    const more = after(withRoomFor(home, "baker", room!), 1)
    expect(promiseOf(more)).toBeUndefined()
    expect(guestOf(more)?.unsettled).toBe(true)
  })

  it("pays once it is late, and doesn't mind who had a room before", () => {
    const evening = atTime(given, ONLY_ONE.until - 1)
    expect(promiseOf(after(evening, 1))).toBeDefined()
    const late = until(evening, (state) => !promiseOf(state))
    expect(moneyOf(late) - moneyOf(evening)).toBe(ONLY_ONE.pays)
    expect(guestOf(late)?.unsettled).toBeUndefined()
  })
})
