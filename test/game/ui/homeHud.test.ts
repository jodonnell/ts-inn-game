import { nowOf } from "@/src/game/sim/weather"
import { bringsSurge } from "@/src/shared/sim/surge"
import { FILTER } from "@/src/game/sim/events/numbers"
import { AIR } from "@/src/game/sim/air"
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
import { withSteps } from "../sim/scrubbers"

const bag: Bag = {
  ...{ x: 40 * TILE, y: 12 * TILE, owner: "ann" },
  ...{ what: ["wood"], foes: [] },
}

describe("what is over the inn", () => {
  const home = (state: WholeState) =>
    homeHudOf(innWorld, state, "ann", TOWN_CONFIG)!

  it("is nothing in the classic game", () => {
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
    expect(told.slip).toEqual([{ id: "armorer", isDone: false }])
  })

  it("tells of the air only once it isn't good, and what it lacks", () => {
    const withAir = (air: number, more: Partial<WholeState> = {}) =>
      home({ ...withTown(begun(), { air }), ...more }).air
    expect(home(begun()).air).toBeNull()
    expect(withAir(AIR.badBelow)).toBeNull()
    expect(withAir(AIR.badBelow - 1)).toBe("clears")
    const power = { out: begun().step, work: 0 }
    expect(withAir(AIR.badBelow - 1, { power })).toBe("bad")
    expect(withAir(AIR.badBelow, { power })).toBeNull()
    expect(withAir(AIR.badBelow / 3, { power })).toBe("worst")
    const full = { filter: { since: 0, work: 0 } }
    const clogged = withTown(after(begun(), FILTER.grace), { events: full })
    expect(home(clogged).air).toBeNull()
    expect(home(withTown(clogged, { air: 1 })).air).toBe("clogged")
    // Also without power, if it would go on by its battery once that is clean.
    const charged = withSteps(withTown(clogged, { air: 1 }), 2)
    expect(home({ ...charged, power }).air).toBe("clogged")
    const empty = withTown(charged, { battery: 0 })
    expect(home({ ...empty, power }).air).toBe("worst")
    // Once there was none left it clears by itself.
    const airing = withTown(begun(), { air: 1, airing: begun().step + 9 })
    expect(home({ ...airing, power }).air).toBe("airs")
  })

  it("tells of a surge as it comes and while it is there, for the tank", () => {
    const surging = (minutes: number, steps = 0) => {
      const state = withSteps(begun(), steps)
      const at = Math.round(nowOf(state)) + minutes
      return home({ ...state, weather: bringsSurge(state.weather!, at) }).surge
    }
    expect(home(begun()).surge).toBeNull()
    expect(surging(10)).toBe("warns")
    expect(surging(-10)).toBe("on")
    // There is nothing to fear for the tank then.
    expect(surging(10, 3)).toBe("sealed")
    expect(surging(-10, 3)).toBe("sealed")
    expect(surging(-10, 2)).toBe("on")
  })

  it("is paler the worse the air is, up to a limit, and not at all in good air", () => {
    const pale = (air: number) => home(withTown(begun(), { air })).pale
    expect(home(begun()).pale).toBe(0)
    expect(pale(AIR.badBelow)).toBe(0)
    expect(pale(AIR.badBelow / 2)).toBeGreaterThan(0)
    expect(pale(1)).toBeGreaterThan(pale(AIR.badBelow / 2))
    expect(pale(0)).toBe(1)
  })

  it("strikes off what is done", () => {
    const state = withTown(begun(), {
      heard: ["fridge", "baker"],
      had: ["food"],
    })
    expect(home(state).slip).toEqual([
      { id: "fridge", isDone: true },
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
