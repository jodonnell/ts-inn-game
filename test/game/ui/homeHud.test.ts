import { atInn } from "@/src/game/sim/people"
import { describe, expect, it } from "vitest"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { FOUND, LOOT } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { placeOfTalker } from "@/src/game/sim/acts"
import { TILE } from "@/src/outside/town/sim/place"
import type { Bag } from "@/src/outside/town/sim/state"
import { findRoom, roomAt } from "@/src/sim/world"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { nightMinute } from "@/src/game/sim/stepTown"
import { goOut } from "@/src/game/sim/leaving"
import { placeNameOf, streetHudOf } from "@/src/outside/town/ui/townHud"
import { homeHudOf, newsOf } from "@/src/game/ui/homeHud"
import { after, atTime, begun, pressing, withAt, withTown } from "../sim/days"

const bag: Bag = {
  ...{ x: 40 * TILE, y: 12 * TILE, owner: "ann" },
  ...{ what: ["wood"], foes: [] },
}

describe("what is over the inn", () => {
  const home = (state: WholeState) =>
    homeHudOf(innWorld, state, "ann", TOWN_CONFIG)!

  it("is nothing in the usual game", () => {
    const { town: _, ...usual } = begun()
    void _
    expect(homeHudOf(innWorld, usual, "ann", TOWN_CONFIG)).toBeNull()
  })

  it("shows what somebody says to the player, and writes down what they heard", () => {
    const state = begun()
    const { teller } = state.town!
    const beside = withAt(state, placeOfTalker(state, teller!)!)
    expect(home(beside).slip).toEqual([])
    expect(home(beside).prompt).toMatchObject({ kind: "talk" })
    const told = home(after(beside, 1, { ann: pressing }))
    expect(told.talk).toMatchObject({ who: teller, page: 0, isLast: false })
    expect(told.slip).toEqual([{ id: "baker", isDone: false }])
  })

  it("strikes off what is done", () => {
    const { town } = begun()
    const state = withTown(begun(), {
      heard: ["medicine", "baker"],
      patient: { ...town!.patient!, since: 3 },
    })
    expect(home(state).slip).toEqual([
      { id: "medicine", isDone: true },
      { id: "baker", isDone: false },
    ])
  })

  it("says where a bag was left, and what there is on the shelf", () => {
    const stock = Object.fromEntries(
      LOOT.map((each) => [each, each === "flour" ? 2 : 0]),
    ) as Record<(typeof LOOT)[number], number>
    const { bags, stock: seen } = home(
      withTown(begun(), { bags: [bag], stock }),
    )
    expect(bags).toEqual([{ isOwn: true, place: placeNameOf(TOWN, bag) }])
    expect(seen).toEqual([["flour", 2]])
    // One's own weapon is there too, but not that of somebody else.
    const armed = home(
      withTown(begun(["ann", "bob"]), {
        stock: { ...stock, flour: 0 },
        people: { ann: atInn(["shotgun"]), bob: atInn(["nailer"]) },
      }),
    )
    expect(armed.stock).toEqual([["shotgun", 1]])
  })

  it("has only guests in the same room ask for bread, and only while there is some", () => {
    const state = begun()
    const [one] = state.guests
    const bread = (loaves: number) => ({
      ...{ day: 2, loaves, had: [] },
      wanted: [{ guest: one.id, since: 0 }],
    })
    const beside = withAt(state, one.place)
    expect(home(withTown(beside, { bread: bread(2) })).wants).toEqual([one.id])
    expect(home(withTown(state, { bread: bread(2) })).wants).toEqual([])
    const none = withTown(beside, { bread: bread(0) })
    expect(home(none).wants).toEqual([])
    const last = withTown(none, { carries: ["ann"] })
    expect(home(last).wants).toEqual([one.id])
  })

  it("has a guest in the lobby remark on the trophy now and then, but not all the time", () => {
    const state = begun()
    const { stock } = state.town!
    const said = (trophy: number) =>
      Array.from({ length: 60 }, (_, i) =>
        home({
          ...withTown(state, { stock: { ...stock, trophy } }),
          step: state.step + i * 50,
        }),
      ).map(({ remarks }) => remarks)
    expect(new Set(said(0))).toEqual(new Set([null]))
    const some = said(1)
    expect(some).toContain(null)
    const who = some.find((each) => each !== null)!
    const place = state.guests.find(({ id }) => id === who)!.place
    expect(findRoom(innWorld, place)).toBe(roomAt(innWorld, innWorld.desk))
  })

  it("says when one can go out", () => {
    expect(home(begun()).door).toBe("open")
    expect(home(atTime(begun(), DAY.opens - 1)).door).toBe("closed")
    expect(home(atTime(begun(), DAY.evening)).door).toBe("open")
  })
})

it("counts up what was brought home, the best last, and what of it can be got back", () => {
  const news = newsOf(
    {
      ...{ kind: "home", at: 5, baker: true },
      brought: ["silver", "tins", "tins", "medicine"],
    },
    [],
  )
  expect(news.pieces.map(({ what }) => what)).toEqual([
    "tins",
    "tins",
    "medicine",
    "silver",
  ])
  const worth = 2 * FOUND.tins.worth + FOUND.silver.worth + FOUND.medicine.worth
  expect(news.total).toBe(worth)
})

it("has it get light over the street as late as it is at the inn", () => {
  const evening = atTime(begun(), DAY.evening)
  const out = goOut(evening, evening.town!)
  const isDawnNear = (state: WholeState) =>
    streetHudOf(
      ...([TOWN, state.yard!, state.town!] as const),
      { step: state.step, minute: nightMinute(state, TOWN_CONFIG) },
      "ann",
    )!.isDawnNear
  expect(isDawnNear(out)).toBe(false)
  const late = atTime(out, 24 * 60 - 1)
  const steps = Math.round((DAY.warns - 24 * 60 + 2) / 0.08)
  expect(isDawnNear({ ...late, step: late.step + steps })).toBe(true)
})

describe("before the first trip, which takes both", () => {
  const noon = atTime(begun(["ann", "bob"]), (24 + 12) * 60)
  const first = withTown(noon, { isFirstNext: true })
  const said = (state: WholeState) =>
    ["ann", "bob"].map(
      (id) => homeHudOf(innWorld, state, id, TOWN_CONFIG)!.together,
    )
  const out = innWorld.wayOut!

  it("tells who is at the door to wait, and the other to come", () => {
    expect(said(first)).toEqual([null, null])
    expect(said(withAt(first, out, "ann"))).toEqual(["wait", "come"])
    expect(said(withAt(first, out, "bob"))).toEqual(["come", "wait"])
  })

  it("tells nobody of it on other days, or who has only a bag for the bin", () => {
    expect(said(withAt(noon, out, "ann"))).toEqual([null, null])
    const withBag = withTown(first, { errands: ["ann"] })
    expect(said(withAt(withBag, out, "ann"))).toEqual([null, null])
  })
})
