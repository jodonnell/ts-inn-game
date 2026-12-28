import { expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { NEW_EVENTS } from "@/src/game/sim/events/list"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { goOut } from "@/src/game/sim/leaving"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { unhunted } from "../../outside/town/sim/field"
import { after, pressing, until, withAt, withTown } from "./days"

/* What a day may bring with two at the inn, whoever is a guest there, for as long as it goes on. */

const PLAYERS = ["ann", "bob"]
const begins = (event: string, seed = 5) =>
  eventInTown(innWorld, { seed, players: PLAYERS, event })
const eventsOf = (state: WholeState) => state.town?.events

it.each(NEW_EVENTS.map(({ id }) => id))(
  "is a right state all through %s, if nobody does anything",
  (id) => {
    for (const seed of [1]) {
      let state = begins(id, seed)
      const { step } = state
      let hasBegun = false
      for (let i = 0; i < 90; i += 1) {
        state = after(state, 60)
        hasBegun ||= eventsOf(state) !== undefined
        const at = [seed, state.step - step, eventsOf(state)]
        expect([at, stateOf(state, innWorld) !== null]).toEqual([at, true])
      }
      expect([seed, hasBegun]).toEqual([seed, true])
    }
  },
)

it.each(NEW_EVENTS.map(({ id }) => id))(
  "goes on with %s at the inn while one is out",
  (id) => {
    const before = begins(id)
    const out = goOut(before, before.town!, false, ["ann"])
    let state: WholeState = {
      ...withTown(out, { night: unhunted(out.town!.night!) }),
      yard: { ...out.yard!, foes: {} },
    }
    let hasBegun = false
    for (let i = 0; i < 30; i += 1) {
      state = after(state, 60)
      hasBegun ||= isOut(state, "ann") && eventsOf(state) !== undefined
      expect([i, stateOf(state, innWorld) !== null]).toEqual([i, true])
    }
    expect(hasBegun).toBe(true)
  },
)

it("lets go of all else that a guest was about as they go for a walk", () => {
  const before = begins("went-out")
  const guests = before.guests.map((guest) => {
    const { doing: _, seat: __, ...rest } = guest
    void [_, __]
    return {
      ...{ ...rest, plan: "sit" as const, hungover: true as const },
      ...{ shift: { from: 0, until: 60 }, cup: 1, leavesMess: true as const },
    }
  }) as unknown as WholeState["guests"]
  const goes = until(
    { ...before, guests },
    (state) => eventsOf(state)?.wentOut !== undefined,
  )
  const walker = goes.guests.find(
    ({ id }) => id === eventsOf(goes)!.wentOut!.who,
  )!
  for (const each of ["hungover", "shift", "cup", "leavesMess", "seat"])
    expect(Object.keys(walker)).not.toContain(each)
})

it("gives only one of two groups a room if both players say yes at once", () => {
  const ask = until(
    begins("two-groups"),
    (state) => eventsOf(state)?.twoGroups?.does === "ask",
  )
  const [one, other] = eventsOf(ask)!.twoGroups!.ones
  // Another room is ready as well.
  const [gone] = ask.guests
  const roomy = {
    ...ask,
    guests: ask.guests.filter((guest) => guest !== gone),
    keys: { ...ask.keys, [gone.room!]: "rack" as const },
  }
  let now = withAt(withAt(roomy, one.place, "ann"), other.place, "bob")
  const both = { ann: pressing, bob: pressing }
  for (let i = 0; i < 4; i += 1) now = after(now, 1, both)
  expect(now.guests).toHaveLength(roomy.guests.length + 1)
  expect(eventsOf(now)!.twoGroups!.ones).toHaveLength(1)
})

it("ends a talk with who is away, so that nobody stands there for ever", () => {
  const siphons = until(
    begins("hose"),
    (state) => eventsOf(state)?.hose?.does === "siphons",
  )
  const { who } = eventsOf(siphons)!.hose!
  const { place } = siphons.guests.find(({ id }) => id === who)!
  const talks = after(withAt(siphons, place, "ann"), 1, { ann: pressing })
  expect(eventsOf(talks)!.talks!.ann.who).toBe(who)
  const players = talks.players.map((each) =>
    each.id === "ann" ? { ...each, away: true as const } : each,
  )
  expect(
    eventsOf(
      after({ ...talks, players }, 1, {
        ann: { ...pressing, interactPressed: false, away: "briefly" },
      }),
    )!.talks,
  ).toBeUndefined()
})

it("takes no event at a time that isn't on its day, or twice", () => {
  const state = begins("hose")
  const [due] = state.troubles.due
  const withDue = (all: readonly unknown[]) =>
    stateOf({ ...state, troubles: { ...state.troubles, due: all } }, innWorld)
  expect(withDue([due])).not.toBeNull()
  expect(withDue([{ ...due, at: "soon" }])).toBeNull()
  expect(withDue([{ ...due, at: due.at + 5 * 24 * 60 }])).toBeNull()
  expect(withDue([due, due])).toBeNull()
})
