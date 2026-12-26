import { describe, expect, it } from "vitest"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { TOWN_CONFIG } from "@/src/sim/town/config"
import { FOUND, LOOT } from "@/src/sim/town/gives"
import { DAY } from "@/src/sim/town/hours"
import { LINES, type LineId } from "@/src/sim/town/lines"
import { placeOfTalker } from "@/src/sim/town/acts"
import { TILE } from "@/src/sim/town/place"
import type { Bag, Night } from "@/src/sim/town/state"
import { findRoom, roomAt } from "@/src/sim/world"
import { TOWN } from "@/src/sim/town/theMap"
import { nightMinute } from "@/src/sim/town/step"
import { goOut } from "@/src/game/sim/leaving"
import { placeNameOf, streetHudOf } from "@/src/ui/town/townHud"
import { homeHudOf, newsOf } from "@/src/game/ui/homeHud"
import { TOWN_WORDS } from "@/src/ui/town/townWords"
import {
  after,
  atTime,
  begun,
  pressing,
  withAt,
  withTown,
} from "../../sim/town/days"

const LOCALES = ["en", "es"] as const

describe("the words of the town", () => {
  it.each(LOCALES)("has all parts of each line in %s", (locale) => {
    const { lines } = TOWN_WORDS[locale]
    for (const id of Object.keys(LINES) as LineId[])
      expect([id, lines[id].length]).toEqual([id, LINES[id].pages])
  })

  it.each(LOCALES)("has a name in %s for each place of the map", (locale) => {
    const { places } = TOWN_WORDS[locale]
    for (const { id } of [...TOWN.buildings, ...TOWN.parts])
      expect(places).toHaveProperty(id)
  })
})

/** Out in the street, on the first night. */
const out = (state: WholeState = begun()): WholeState => {
  const evening = atTime(state, DAY.opens)
  return goOut(evening, evening.town!)
}
const withNight = (state: WholeState, more: Partial<Night>) =>
  withTown(state, { night: { ...state.town!.night!, ...more } })
const standingAt = (state: WholeState, x: number, y: number): WholeState => ({
  ...state,
  yard: {
    ...state.yard!,
    fighters: {
      ...state.yard!.fighters,
      ann: { ...state.yard!.fighters.ann, x, y },
    },
  },
})
const seen = (state: WholeState) =>
  streetHudOf(
    ...([TOWN, state.yard!, state.town!] as const),
    { step: state.step, minute: nightMinute(state, TOWN_CONFIG) },
    "ann",
  )
const bag: Bag = {
  ...{ x: 40 * TILE, y: 12 * TILE, owner: "ann" },
  ...{ what: ["wood"], foes: [] },
}

describe("what is over the street", () => {
  // One that somebody can stand before, to the south of it
  const spot = TOWN.spots.find(({ always }) => always === "medicine")!
  const beside = (state: WholeState) =>
    standingAt(state, spot.x + spot.width / 2, spot.y + spot.height + TILE / 2)

  it("says what E does here: nothing, or search, or free somebody", () => {
    expect(seen(out()).prompt).toBeNull()
    expect(seen(beside(out())).prompt).toBe("search")
    const { baker } = TOWN.people
    expect(seen(standingAt(out(), baker.x, baker.y + TILE)).prompt).toBe("free")
  })

  it("tells of a bag beside one, and of a backpack that nothing fits into", () => {
    const state = withNight(standingAt(out(), bag.x, bag.y), { bags: [bag] })
    expect(seen(state).prompt).toBe("fetchBag")
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    expect(seen(withNight(state, { packs: { ann: tins } })).prompt).toBe(
      "bagIsFull",
    )
  })

  it("shows what is uncovered in what one looks into, and only how many more there are", () => {
    const state = withNight(beside(out()), {
      searches: { ann: { spot: spot.id, since: 0 } },
      lies: { [spot.id]: ["wood", null, "silver", "tins"] },
      uncovered: { [spot.id]: { shown: 3, took: 7 } },
      packs: { ann: ["flour"] },
    })
    const { open, prompt } = seen(state)
    expect(prompt).toBeNull()
    expect(open!.there).toEqual([
      { what: "wood", fits: true },
      { what: null },
      { what: "silver", fits: true },
      { isCovered: true },
    ])
    // Not what it is, but that it is being uncovered
    expect(JSON.stringify(open!.there)).not.toContain("tins")
    expect(open!.share).toBeGreaterThan(0)
    expect(open).toMatchObject({ used: FOUND.flour.size, most: 8 })
  })

  it("warns before it gets light", () => {
    const at = (minute: number) => seen(atTime(out(), minute % (24 * 60)))
    expect(at(DAY.opens).isDawnNear).toBe(false)
    const late = { ...atTime(out(), 24 * 60 - 1) }
    const steps = Math.round((DAY.warns - 24 * 60 + 2) / 0.08)
    expect(seen({ ...late, step: late.step + steps }).isDawnNear).toBe(true)
  })
})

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
      patient: { ...town!.patient, since: 3 },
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
    const rounds = { shells: 0, nails: 0 }
    const armed = home(
      withTown(begun(["ann", "bob"]), {
        kept: {
          ann: { arms: ["shotgun"], rounds },
          bob: { arms: ["mop"], rounds },
        },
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

  it("says when one can go out, and for how long the other is waited for", () => {
    expect(home(begun()).door).toBe("closed")
    expect(home(atTime(begun(), DAY.opens)).door).toBe("open")
    const state = atTime(begun(["ann", "ben"]), DAY.opens)
    const waited = withTown(state, { waits: state.step - 100 })
    expect(home(waited).waits).toBe((DAY.waits - 100) / 20)
  })
})

it("knows where in the town something is", () => {
  const { baker } = TOWN.people
  expect(placeNameOf(TOWN, baker)).toBe("bakery")
  const [part] = TOWN.parts
  const { x, y, height } = part.area
  expect(placeNameOf(TOWN, { x: x + TILE, y: y + height / 2 })).toBe(part.id)
  expect(placeNameOf(TOWN, { x: -TILE, y: 0 })).toBeNull()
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
