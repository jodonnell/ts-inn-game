import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { STANDS, VOTE } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { middleOf } from "@/src/shared/sim/places"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { frontDoorOf } from "@/src/sim/ways"
import { findRoom, roomAt } from "@/src/sim/world"
import { after, atTime, hearingOut, hidden, until, withAt } from "./days"

/* The guests have voted that nobody leaves them alone at the inn. */

const voteOf = (state: WholeState) => state.town?.events?.vote
const begins = eventInTown(innWorld, {
  ...{ seed: 5, players: ["ann", "bob"], event: "vote" },
})
const asks = until(begins, (state) => voteOf(state)?.does === "asks")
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

  it("pay for the promise once it has been kept, each the same", () => {
    const voters = asks.guests.filter(({ room }) => room !== null).length
    expect(voters).toBeGreaterThan(1)
    expect(moneyOf(promised)).toBe(moneyOf(asks))
    expect(stateOf(promised, innWorld)).not.toBeNull()
    const late = atTime(promised, VOTE.until - 1)
    const over = until(late, (state) => !voteOf(state))
    expect(moneyOf(over) - moneyOf(late)).toBe(VOTE.pays * voters)
    expect(mindingIn(without(over, "ann", "bob"))).toEqual(mindingIn(promised))
  })

  it("don't mind that one goes out for as long as the other is in", () => {
    const one = without(promised, "ann")
    expect(voteOf(one)?.does).toBe("trusts")
    expect(mindingIn(one)).toEqual(mindingIn(promised))
  })

  it("pay nothing, and all mind, if nobody is in", () => {
    const left = without(promised, "ann", "bob")
    expect(voteOf(left)).toBeUndefined()
    expect(moneyOf(left)).toBe(moneyOf(asks))
    expect(mindingIn(left)).toEqual(
      promised.guests.filter(({ room }) => room !== null).map(({ id }) => id),
    )
  })

  it("bear with whoever has lost the link, but not for good", () => {
    const away = { bob: { ...NO_INPUT, away: "briefly" } } as const
    const alone = hidden(goOut(promised, promised.town!, false, ["ann"]))
    const lost = after(alone, VOTE.bears - 1, away)
    expect(voteOf(lost)?.does).toBe("trusts")
    expect(stateOf(lost, innWorld)).not.toBeNull()
    // Whoever is back in time has kept it.
    expect(voteOf(after(after(lost, 2), VOTE.bears - 1, away))).toBeDefined()
    expect(voteOf(after(lost, 3, away))).toBeUndefined()
  })

  it("wait near the door for somebody to be in, if nobody was", () => {
    const out = until(
      without(begins, "ann", "bob"),
      (state) => voteOf(state) !== undefined,
    )
    const waits = after(out, 400)
    expect(voteOf(waits)?.does).toBe("comes")
    expect(mindingIn(waits)).toEqual(mindingIn(out))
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
