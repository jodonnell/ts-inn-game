import { describe, expect, it } from "vitest"
import { heardOfEvents } from "@/src/game/session/eventEars"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { ONE_TOO_MANY } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { WholeState } from "@/src/game/sim/state"
import { eventsHudOf } from "@/src/game/ui/eventsHud"
import { todayOf } from "@/src/sim/clock"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { findRoom } from "@/src/sim/world"
import { after, hearingOut, until, withAt, withTown } from "./days"

/* A guest counts all others by night, door by door, and comes to one too many. */

const countOf = (state: WholeState) => state.town?.events?.count
const knocks = until(
  eventInTown(innWorld, {
    ...{ seed: 5, players: ["ann", "bob"], event: "one-too-many" },
  }),
  (state) => countOf(state)?.does === "knocks",
)
const { who } = countOf(knocks)!
const counterIn = (state: WholeState) =>
  state.guests.find(({ id }) => id === who)!
const mindingIn = ({ guests }: WholeState) =>
  guests.flatMap(({ id, unsettled }) => (unsettled ? [id] : []))
const isOver = (state: WholeState) => !countOf(state)
const helped = hearingOut(withAt(knocks, counterIn(knocks).place, "ann"))

/** Until it is over, with these beside whoever counts all along, and for how many steps. */
const along = (from: WholeState, ...ids: readonly string[]) => {
  let state = from
  let steps = 0
  for (; !isOver(state) && steps < 6000; steps += 1)
    state = after(
      ids.reduce((now, id) => withAt(now, counterIn(now).place, id), state),
      1,
    )
  return { state, steps }
}

describe("a guest who counts the others by night", () => {
  it("goes from door to door, says a number at each, and goes on to the next", () => {
    const [first] = countOf(knocks)!.left
    expect(counterIn(knocks).place).toEqual(
      innWorld.guestRooms[first].hallwayEntrance,
    )
    expect(stateOf(knocks, innWorld)).not.toBeNull()
    expect(eventsHudOf(innWorld, knocks, "ann")!.sayings).toEqual([
      { who, says: "counts", number: 1 },
    ])
    const next = until(knocks, (state) => countOf(state)?.did === 1)
    expect(countOf(next)!.left).not.toContain(first)
  })

  it("has all mind who are in their rooms if nobody does anything, and goes to bed", () => {
    const over = until(knocks, isOver, {}, 9000)
    // Who still sits in the lobby isn't woken.
    const inRooms = knocks.guests.filter(
      ({ id, room, place }) =>
        id !== who && room !== null && findRoom(innWorld, place) === room,
    )
    expect(inRooms.length).toBeGreaterThan(1)
    expect(mindingIn(over)).toEqual(
      expect.arrayContaining(inRooms.map(({ id }) => id)),
    )
    expect(mindingIn(over)).not.toContain(who)
    expect(stateOf(over, innWorld)).not.toBeNull()
  })

  it("wakes nobody while somebody counts along, and gives something for it", () => {
    expect(countOf(helped)?.isHelped).toBe(true)
    const { state } = along(helped, "ann")
    expect(isOver(state)).toBe(true)
    expect(mindingIn(state)).toEqual(mindingIn(knocks))
    expect(moneyOf(state) - moneyOf(helped)).toBe(ONE_TOO_MANY.pays)
  })

  it("gives nothing for it once somebody has been woken", () => {
    const woken = until(knocks, (state) => countOf(state)?.did === 1)
    const asked = hearingOut(withAt(woken, counterIn(woken).place, "ann"))
    expect(countOf(asked)?.isHelped).toBe(true)
    const { state } = along(asked, "ann")
    expect(isOver(state)).toBe(true)
    expect(mindingIn(state)).toEqual(mindingIn(woken))
    expect(moneyOf(state)).toBe(moneyOf(woken))
    expect(stateOf(asked, innWorld)).not.toBeNull()
  })

  it("is done sooner if two count along", () => {
    const [one, both] = [["ann"], ["ann", "bob"]].map(
      (ids) => along(helped, ...ids).steps,
    )
    expect(both).toBeLessThan(one)
  })

  it("wakes the others again if whoever counted along goes away", () => {
    const left = until(withAt(helped, innWorld.desk), isOver, {}, 9000)
    expect(mindingIn(left).length).toBeGreaterThan(mindingIn(knocks).length)
    expect(moneyOf(left)).toBe(moneyOf(helped))
  })

  it("is sent to bed by who walks off, and leaves the next day", () => {
    const talks = hearingOut(withAt(knocks, counterIn(knocks).place, "ann"), 1)
    const off = after(withAt(talks, innWorld.desk, "ann"), 2)
    expect(isOver(off)).toBe(true)
    expect(mindingIn(off)).toEqual([...mindingIn(knocks), who])
    expect(counterIn(off).checksOut).toBe(todayOf(off, CONFIG) + 1)
  })

  it("is heard as they knock, by who is near them", () => {
    const heardAt = (state: WholeState) =>
      heardOfEvents(
        ...([innWorld, { ...state, step: countOf(state)!.since - 1 }] as const),
        ...([state, "ann"] as const),
      ).map(({ name }) => name)
    const near = withAt(knocks, counterIn(knocks).place, "ann")
    expect(heardAt(near)).toContain("knocks")
    const count = { ...countOf(knocks)!, isHelped: true } as const
    expect(heardAt(withTown(near, { events: { count } }))).toEqual([])
  })
})
