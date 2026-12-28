import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { ONLY_ONE } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, roomAt } from "@/src/sim/world"
import { after, atTime, hearingOut, until, withAt } from "./days"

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

  it("moves in and pays at once if one agrees", () => {
    expect(visitOf(given)).toBeUndefined()
    expect(guestOf(given)?.room).toBeTruthy()
    expect(moneyOf(given) - moneyOf(asks)).toBe(ONLY_ONE.pays)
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

  it("takes the money back and minds as soon as somebody else gets a room", () => {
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

  it("takes back no more than there is", () => {
    const [first] = given.guests
    const poor = {
      ...given,
      earned: { ...given.earned!, inAll: given.earned!.inAll - moneyOf(given) },
      guests: [...given.guests, { ...first, id: "somebody-else" }],
    }
    expect(moneyOf(poor)).toBe(0)
    expect(moneyOf(after(poor, 1))).toBe(0)
  })

  it("doesn't mind who had a room before, nor who gets one once it is late", () => {
    const evening = atTime(given, ONLY_ONE.until - 1)
    expect(promiseOf(after(evening, 1))).toBeDefined()
    const late = until(evening, (state) => !promiseOf(state))
    expect(moneyOf(late)).toBeGreaterThanOrEqual(moneyOf(given))
    expect(guestOf(late)?.unsettled).toBeUndefined()
  })
})
