import { atInn } from "@/src/game/sim/people"
import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { waresAt } from "@/src/game/sim/acts"
import { bakesAt } from "@/src/game/sim/places"
import { goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import { innHas, takenOut } from "@/src/game/sim/storeroom"
import { hasNoFood, isDry } from "@/src/game/sim/supplies"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { BREAD, WARES } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import type { Place } from "@/src/sim/world"
import { middleOf } from "@/src/shared/sim/places"
import {
  after,
  atTime,
  begun,
  hidden,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* Where what was brought home is kept, and what of it the inn has. */

const both = ["ann", "bob"]
const chestOf = (all: readonly LootId[]) => packOf(all, CHEST)
const soaps = (many: number): readonly LootId[] =>
  Array.from({ length: many }, () => "soap" as const)
const CELLS = CHEST.columns * CHEST.rows
const evening = (more: Partial<Town> = {}) =>
  withTown(atTime(begun(both), DAY.evening + 10), more)

/** Home again from a night with these in their backpacks, by the door. */
const backWith = (
  from: WholeState,
  packs: Readonly<Record<string, Pack>>,
): WholeState => {
  const out = goOut(from, from.town!)
  const door = middleOf(TOWN.home.door)
  const fighters = Object.fromEntries(
    Object.entries(out.yard!.fighters).map(([id, each]) => [
      id,
      { ...each, ...door },
    ]),
  )
  const night = { ...out.town!.night!, packs, leaves: { ann: 0, bob: 0 } }
  return until(
    {
      ...withTown(out, { night }),
      yard: { ...out.yard!, foes: {}, fighters },
    },
    ({ yard }) => yard === undefined,
  )
}
const inChest = ({ town }: WholeState) => whatIn(town!.chest).toSorted()
const isLetIn = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld) !== null

describe("what comes home", () => {
  const emptyHanded = backWith(evening(), { ann: [], bob: [] })
  const home = backWith(evening(), {
    ann: packOf(["food", "wood", "comb", "money"]),
    bob: packOf(["medicine", "wine", "shotgun"]),
  })

  it("goes into the chest, but for what has a place of its own or is sold", () => {
    expect(inChest(home)).toEqual(["comb", "wine", "wood"])
    // The inn has had some of its own meanwhile.
    const { stock } = emptyHanded.town!
    expect(home.town!.stock).toEqual({
      ...{ ...stock, food: stock.food + 1, medicine: stock.medicine + 1 },
    })
    expect(whatIn(home.town!.packs.ann)).toEqual([])
    // Whoever has a weapon keeps it with them.
    expect(whatIn(home.town!.packs.bob)).toEqual(["shotgun"])
    expect(isLetIn(home)).toBe(true)
  })

  it("has all that the inn uses up where that is used, cans of both sizes too", () => {
    const used = ["food", "water", "fuel", "littleFuel"] as const
    const home = backWith(evening(), {
      ...{ ann: packOf(used.slice(0, 2)), bob: packOf(used.slice(2)) },
    })
    const { stock } = emptyHanded.town!
    for (const each of used)
      expect(home.town!.stock[each]).toBe(stock[each] + 1)
    expect(inChest(home)).toEqual([])
  })

  it("stays in the backpack if there is no room, goes out again, and is no news then", () => {
    const pack = packOf(["blanket", "comb"])
    const full = evening({ chest: chestOf(soaps(CELLS - 1)) })
    const back = backWith(full, { ann: pack, bob: [] })
    expect(back.town!.chest).toHaveLength(CELLS)
    // As it lay in it
    const left = pack.filter(({ what }) => what === "blanket")
    expect(back.town!.packs.ann).toEqual(left)
    expect(isLetIn(back)).toBe(true)
    const next = atTime(back, DAY.evening + 60)
    const out = goOut(next, next.town!)
    expect(out.town!.night!.packs).toEqual({ ann: left, bob: [] })
    const more = packOf(["blanket", "tins"])
    const again = backWith(next, { ann: more, bob: [] })
    expect(again.town!.news!.ann.brought).toEqual(["tins"])
    expect(whatIn(again.town!.packs.ann)).toEqual(["blanket"])
  })

  it("is lost with the backpack by who doesn't come home by themselves", () => {
    const pack = packOf(["blanket"])
    const out = goOut(evening(), { ...evening().town!, packs: { ann: pack } })
    const late = { ...out, step: atTime(out, DAY.dawn).step }
    const home = until(late, ({ yard }) => yard === undefined)
    expect(home.town!.packs.ann ?? []).toEqual([])
    expect(inChest(home)).toEqual([])
    expect(home.town!.bags.map(({ what }) => what)).toEqual([["blanket"]])
  })

  it("has a weapon out there again that was kept, with its rounds", () => {
    const rounds = roundsOf(
      goOut(evening(), evening().town!).yard!.fighters.ann,
    )
    const people = { ann: atInn(["shotgun"], rounds), bob: atInn() }
    const armed = evening({ people })
    const out = goOut(armed, armed.town!)
    expect(whatIn(out.town!.night!.packs.ann)).toEqual(["shotgun"])
  })
})

describe("what the inn has", () => {
  const having = begun().town!
  const town: Town = { ...having, chest: chestOf(["soap", "comb", "soap"]) }

  it("is in the chest, or at a place of its own", () => {
    expect(innHas(town, "soap")).toBe(2)
    expect(innHas(town, "book")).toBe(0)
    expect(innHas(town, "water")).toBe(having.stock.water)
  })

  it("is taken out one at a time, and not if there is none", () => {
    const one = takenOut(town, "soap")!
    expect(innHas(one, "soap")).toBe(1)
    expect(whatIn(one.chest).toSorted()).toEqual(["comb", "soap"])
    expect(takenOut(town, "book")).toBeNull()
    const water = takenOut(town, "water")!
    expect(innHas(water, "water")).toBe(having.stock.water - 1)
    expect(water.chest).toBe(town.chest)
  })

  it("is on the slip, wherever it is", () => {
    const state = withTown(begun(), { chest: town.chest })
    const { stock } = homeHudOf(innWorld, state, "ann")!
    expect(stock).toContainEqual(["soap", 2])
  })
})

it("has the baker take flour and coffee out of the chest", () => {
  const state = begun()
  const day = dayOf(timeOf(state, CONFIG), CONFIG)
  const baking = withTown(state, {
    residents: {
      baker: { since: 0, place: bakesAt(innWorld, CONFIG)!, thanked: [] },
    },
    bread: { day: day - 1, loaves: 0, wanted: [], had: [] },
    chest: chestOf(["flour", "flour", "coffee"]),
  })
  const next = after(baking, 1).town!
  expect(next.bread).toMatchObject({ loaves: BREAD.loaves, coffee: true })
  expect(whatIn(next.chest)).toEqual(["flour"])
})

describe("what is made for a trip", () => {
  const made = waresAt(innWorld, CONFIG)
  const rich = (place: Place, more: Partial<Town>) => {
    const state = begun()
    const takenBefore = state.takenBefore + 1000
    return withAt(withTown({ ...state, takenBefore }, more), place)
  }
  const makes = (state: WholeState) => after(state, 1, { ann: pressing }).town!

  it.each(made)("costs what is in the chest: $ware", ({ ware, place }) => {
    const { wood, metal } = WARES[ware].needs
    const needs = [
      ...Array.from({ length: wood }, () => "wood" as const),
      ...Array.from({ length: metal }, () => "metal" as const),
    ]
    const town = makes(rich(place, { chest: chestOf([...needs, "soap"]) }))
    expect(town.owns).toEqual([ware])
    expect(whatIn(town.chest)).toEqual(["soap"])
    const chest = chestOf([...needs.slice(1), "soap"])
    const lacking = makes(rich(place, { chest }))
    expect(lacking.owns).toEqual([])
    expect(lacking.chest).toEqual(chest)
  })

  it("takes metal for the filter from wherever there is some", () => {
    const { ware, place } = made.find((each) => each.ware === "filter")!
    const stock = { ...begun().town!.stock, metal: 1 }
    const town = makes(rich(place, { stock, chest: chestOf(["metal"]) }))
    expect(town.owns).toEqual([ware])
    expect(innHas(town, "metal")).toBe(0)
  })
})

it("isn't taken from a friend's window if it is wrong", () => {
  const state = begun()
  expect(isLetIn(state)).toBe(true)
  const wood = { what: "wood", x: 0, y: 0 } as const
  for (const wrong of [
    { chest: [wood, { ...wood, x: 1 }] },
    { chest: [{ ...wood, x: CHEST.columns - 1 }] },
    { packs: { ann: [{ ...wood, y: 2 }] } },
    { chest: [{ ...wood, what: "gold" }] },
    // Two of the same weapon, which nobody carries
    {
      packs: {
        ann: [0, 1].map((y) => ({ what: "shotgun", x: 0, y })),
      },
    },
    { looks: { nobody: { since: 0 } } },
  ])
    expect(isLetIn(withTown(state, wrong as unknown as Partial<Town>))).toBe(
      false,
    )
})

describe("by day", () => {
  /** The next day, at this hour, with a baker at home who bakes, and this in the chest. */
  const dayAt = (hour: number, more: Partial<Town> = {}): WholeState => {
    const state = atTime(begun(both), MINUTES_PER_DAY + hour * 60)
    const day = dayOf(timeOf(state, CONFIG), CONFIG)
    return withTown(state, {
      residents: {
        baker: { since: 0, place: bakesAt(innWorld, CONFIG)!, thanked: [] },
      },
      bread: { day: day - 1, loaves: 0, wanted: [], had: [] },
      ...more,
    })
  }
  const without = { ...begun(both).town!.stock, food: 0, water: 0 }

  it("has the baker bake with what is brought at noon, if there was nothing before", () => {
    const morning = after(dayAt(11), 1)
    expect(morning.town!.bread?.loaves ?? 0).toBe(0)
    const home = backWith(morning, { ann: packOf(["flour"]), bob: [] })
    const next = after(home, 1).town!
    expect(next.bread).toMatchObject({ loaves: BREAD.loaves })
    expect(innHas(next, "flour")).toBe(0)
  })

  it("has coffee with the bread of that day, and a second sack kept for the next", () => {
    const morning = after(dayAt(11, { chest: chestOf(["flour"]) }), 1)
    expect(morning.town!.bread).toMatchObject({ loaves: BREAD.loaves })
    const home = backWith(morning, {
      ann: packOf(["flour", "coffee"]),
      bob: [],
    })
    const next = after(home, 1).town!
    expect(next.bread).toMatchObject({ loaves: BREAD.loaves, coffee: true })
    expect(whatIn(next.chest)).toEqual(["flour"])
    // Once a day
    expect(whatIn(after(home, 5).town!.chest)).toEqual(["flour"])
  })

  it("has food and water opened as they come, for nobody to mind at noon", () => {
    const morning = after(dayAt(11, { stock: without }), 1)
    expect(hasNoFood(morning, CONFIG) && isDry(morning, CONFIG)).toBe(true)
    const home = backWith(morning, {
      ...{ ann: packOf(["food"]), bob: packOf(["water"]) },
    })
    const next = after(home, 1)
    expect(hasNoFood(next, CONFIG) || isDry(next, CONFIG)).toBe(false)
    expect(next.town!.stock).toMatchObject({ food: 0, water: 0 })
    const noon = after(atTime(next, MINUTES_PER_DAY / 2 + 5), 1)
    expect(noon.guests.some(({ hungry, thirsty }) => hungry || thirsty)).toBe(
      false,
    )
  })

  it("has the night's wares made of what has just come", () => {
    const { ware, place } = waresAt(innWorld, CONFIG)[0]
    const rich = dayAt(11)
    const home = backWith(
      { ...rich, takenBefore: rich.takenBefore + 1000 },
      { ann: packOf(["wood", "metal"]), bob: [] },
    )
    const bought = after(withAt(home, place, "ann"), 1, { ann: pressing })
    expect(bought.town!.owns).toEqual([ware])
  })

  it("goes on being used up while everybody is out", () => {
    const early = dayAt(5.9, { chest: chestOf(["flour", "flour"]) })
    const stock = { ...without, food: 2, water: 2 }
    const out = hidden(withTown(early, { stock }))
    const later = after(out, stepsIn(30, CONFIG))
    expect(later.yard).toBeDefined()
    expect(later.town!.stock).toMatchObject({ food: 2, water: 1 })
    expect(whatIn(later.town!.chest)).toEqual(["flour"])
    expect(later.town!.bread!.loaves).toBe(BREAD.loaves)
  })

  it("has guests mind at noon if there is nothing, also while everybody is out", () => {
    const out = hidden(dayAt(11.9, { stock: without }))
    const noon = after(out, stepsIn(15, CONFIG))
    expect(noon.yard).toBeDefined()
    const lodgers = noon.guests.filter(
      ({ room, plan }) => room !== null && plan !== "out",
    )
    expect(lodgers.length).toBeGreaterThan(0)
    for (const guest of lodgers)
      expect(guest).toMatchObject({ hungry: true, thirsty: true })
  })
})
