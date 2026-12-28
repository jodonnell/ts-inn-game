import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { STANDS, VOTE } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { middleOf } from "@/src/shared/sim/places"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { frontDoorOf } from "@/src/sim/ways"
import { findRoom, roomAt } from "@/src/sim/world"
import { after, atTime, hearingOut, hidden, until, withAt } from "./days"

/* The guests have voted that nobody leaves them alone at the inn. */

const voteOf = (state: WholeState) => state.town?.events?.vote
const asks = until(
  eventInTown(innWorld, { seed: 5, players: ["ann", "bob"], event: "vote" }),
  (state) => voteOf(state)?.does === "asks",
)
const { who } = voteOf(asks)!
const speakerIn = (state: WholeState) =>
  state.guests.find(({ id }) => id === who)!
const { place } = speakerIn(asks)
const promised = hearingOut(withAt(asks, place, "ann"))
const mindingIn = ({ guests }: WholeState) =>
  guests.flatMap(({ id, unsettled }) => (unsettled ? [id] : []))
const without = (state: WholeState, ...ids: readonly string[]) =>
  after(hidden(goOut(state, state.town!, false, ids)), 2)

describe("the guests who have voted", () => {
  it("send one to stand near the front door, but not in the way of who goes out", () => {
    expect(findRoom(innWorld, place)).toBe(roomAt(innWorld, innWorld.desk))
    const door = middleOf(frontDoorOf(innWorld)!)
    const far = Math.hypot(door.x - place.x, door.y - place.y)
    expect(far).toBeGreaterThanOrEqual(STANDS.fromDoor * CONFIG.unitsPerTile)
    expect(stateOf(asks, innWorld)).not.toBeNull()
  })

  it("pay for the promise that somebody stays in, each the same", () => {
    const voters = asks.guests.filter(({ room }) => room !== null).length
    expect(voters).toBeGreaterThan(1)
    expect(moneyOf(promised) - moneyOf(asks)).toBe(VOTE.pays * voters)
    expect(stateOf(promised, innWorld)).not.toBeNull()
  })

  it("don't mind that one goes out for as long as the other is in", () => {
    const one = without(promised, "ann")
    expect(voteOf(one)?.does).toBe("trusts")
    expect(mindingIn(one)).toEqual(mindingIn(promised))
  })

  it("take their money back, and all mind, if nobody is in", () => {
    const left = without(promised, "ann", "bob")
    expect(voteOf(left)).toBeUndefined()
    expect(moneyOf(left)).toBe(moneyOf(asks))
    expect(mindingIn(left)).toEqual(
      promised.guests.filter(({ room }) => room !== null).map(({ id }) => id),
    )
  })

  it("have what they paid for by the late afternoon", () => {
    const over = until(
      atTime(promised, VOTE.until - 1),
      (state) => !voteOf(state),
    )
    expect(moneyOf(over)).toBeGreaterThanOrEqual(moneyOf(promised))
    expect(mindingIn(without(over, "ann", "bob"))).toEqual(mindingIn(promised))
  })

  it("are told no by who walks off, or by all who go out past them: one minds", () => {
    const talks = hearingOut(withAt(asks, place, "ann"), 1)
    const off = after(withAt(talks, innWorld.desk, "ann"), 2)
    const past = without(asks, "ann", "bob")
    for (const state of [off, past]) {
      expect(voteOf(state)).toBeUndefined()
      expect(moneyOf(state)).toBe(moneyOf(asks))
      expect(mindingIn(state)).toEqual([...mindingIn(asks), who])
    }
  })

  it("give up in the late afternoon if nobody says anything, and mind nothing", () => {
    const late = until(atTime(asks, VOTE.until - 1), (state) => !voteOf(state))
    expect(mindingIn(late)).toEqual(mindingIn(asks))
    expect(moneyOf(late)).toBe(moneyOf(asks))
  })
})
