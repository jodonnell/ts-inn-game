import { atInn } from "@/src/game/sim/people"
import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { waresAt } from "@/src/game/sim/acts"
import { bakesAt } from "@/src/game/sim/places"
import { goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import { gained } from "@/src/game/sim/events/now"
import { innHas, takenOut } from "@/src/game/sim/storeroom"
import { hasNoFood, isDry } from "@/src/game/sim/supplies"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { roundsOf } from "@/src/outside/combat/sim/raid/kit"
import { BREAD, FOUND, WARES } from "@/src/outside/town/sim/gives"
import { DAY } from "@/src/outside/town/sim/hours"
import { roomOfChest } from "@/src/outside/town/sim/chest"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn, type Pack } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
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
  withPutAway,
  withTown,
  livingHere,
} from "./days"

/* Where what was brought home is kept, and what of it the inn has. */

const both = ["ann", "bob"]
const chestOf = (all: readonly LootId[]) => packOf(all, CHEST)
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
/** The same, once all of that is put away. */
const broughtIn = (...from: Parameters<typeof backWith>): WholeState =>
  withPutAway(backWith(...from))
const inChest = ({ town }: WholeState) => whatIn(town!.chest).toSorted()
const isLetIn = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld) !== null

describe("what comes home", () => {
  const packs = {
    ann: packOf(["food", "wood", "comb", "tins", "money"]),
    bob: packOf(["medicine", "wine", "silver", "shotgun"]),
  }
  const from = evening()
  const home = backWith(from, packs)

  it("stays in the backpack of who brings it, where it lay, but for money", () => {
    const { ann, bob } = home.town!.packs
    expect(ann).toEqual(packs.ann.filter(({ what }) => what !== "money"))
    expect(bob).toEqual(packs.bob)
    expect(inChest(home)).toEqual(inChest(from))
    const emptyHanded = backWith(from, { ann: [], bob: [] })
    expect(home.town!.stock).toEqual(emptyHanded.town!.stock)
    expect(moneyOf(home) - moneyOf(emptyHanded)).toBe(FOUND.money.worth)
    expect(home.town!.people.bob.arms).toEqual(["shotgun"])
    expect(home.town!.had).toEqual(
      expect.arrayContaining(["food", "medicine", "silver"]),
    )
    expect(isLetIn(home)).toBe(true)
  })

  it("is said to go out again, once: the first time that one brings something", () => {
    const says = (state: WholeState, id = "ann") =>
      homeHudOf(innWorld, state, id)!.isToUnpack
    expect(says(from)).toBe(false)
    expect([says(home), says(home, "bob")]).toEqual([true, true])
    expect(says(withPutAway(home))).toBe(false)
    expect(isLetIn(home)).toBe(true)
    // Nor of a weapon, which goes along anyway, nor of nothing
    const armed = { ann: packOf(["shotgun"]), bob: [] }
    const back = backWith(from, armed)
    expect([says(back), says(back, "bob")]).toEqual([false, false])
    const later = atTime(home, DAY.evening + 60)
    const again = backWith(later, packs)
    expect(again.town!.packs.ann).toHaveLength(4)
    expect(says(again)).toBe(false)
    expect(isLetIn(again)).toBe(true)
    const wrong = { unpacks: { ann: "ever" } } as unknown as Partial<Town>
    expect(isLetIn(withTown(home, wrong))).toBe(false)
  })

  it("isn't the inn's until it is put away, all but weapons at once", () => {
    for (const what of ["food", "wood", "wine", "medicine"] as const) {
      const before = innHas(home.town!, what)
      const { town } = withPutAway(home)
      expect(innHas(town!, what)).toBe(before + 1)
    }
    const { town } = withPutAway(home)
    expect(whatIn(town!.packs.ann)).toEqual([])
    expect(whatIn(town!.packs.bob)).toEqual(["shotgun"])
  })

  it("goes out again with who doesn't, takes up room there, and is no news then", () => {
    const pack = packOf(["blanket", "comb"])
    const back = backWith(evening(), { ann: pack, bob: [] })
    const next = atTime(back, DAY.evening + 60)
    const out = goOut(next, next.town!)
    expect(out.town!.night!.packs).toEqual({ ann: pack, bob: [] })
    const more = packOf(["blanket", "comb", "tins"])
    const again = backWith(next, { ann: more, bob: [] })
    expect(again.town!.news!.ann.brought).toEqual(["tins"])
    expect(again.town!.packs.ann).toEqual(more)
  })

  it("is put away for who leaves the game for good, for nothing to be stuck", () => {
    const gone = after(home, 1, { bob: { ...NO_INPUT, away: "forGood" } })
    expect(whatIn(gone.town!.packs.bob)).toEqual(["shotgun"])
    expect(inChest(gone)).toEqual(["silver", "wine"])
    expect(gone.town!.packs.ann).toEqual(home.town!.packs.ann)
    const briefly = after(home, 1, { bob: { ...NO_INPUT, away: "briefly" } })
    expect(briefly.town!.packs.bob).toEqual(home.town!.packs.bob)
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
  const place = bakesAt(innWorld, CONFIG)!
  const baking = withTown(livingHere(state, { baker: { place } }), {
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

describe("shelves over the chest", () => {
  const SOAPS = CHEST.columns * CHEST.rows
  const full = chestOf(Array.from({ length: SOAPS }, () => "soap" as const))
  /** An inn in which none are to be built any more. */
  const built = (): WholeState => {
    const { shelves: _, ...projects } = begun().projects!
    void _
    return { ...begun(), projects }
  }

  it("have what comes when the chest is full, and are the inn's too", () => {
    const town = { ...begun().town!, chest: full }
    expect(whatIn(gained(town, "comb").chest)).not.toContain("comb")
    const put = gained({ ...town, shelves: 1 }, "comb")
    expect(whatIn(put.chest)).toContain("comb")
    expect(innHas(put, "comb")).toBe(1)
    expect(isLetIn(withTown(built(), put))).toBe(true)
  })

  it("aren't taken from a friend's window if there are too few or many", () => {
    const state = built()
    const last = { what: "soap", x: 0, y: roomOfChest(1).rows - 1 } as const
    const isRight = (more: object) =>
      isLetIn(withTown(state, more as Partial<Town>))
    expect(isRight({ chest: [last] })).toBe(false)
    expect(isRight({ chest: [last], shelves: 1 })).toBe(true)
    for (const shelves of [0, -1, 0.5, SHELVES.most + 1, "1"])
      expect(isRight({ shelves })).toBe(false)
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
    const place = bakesAt(innWorld, CONFIG)!
    return withTown(livingHere(state, { baker: { place } }), {
      bread: { day: day - 1, loaves: 0, wanted: [], had: [] },
      ...more,
    })
  }
  const without = { ...begun(both).town!.stock, food: 0, water: 0 }

  it("has the baker bake with what is brought at noon, if there was nothing before", () => {
    const morning = after(dayAt(11), 1)
    expect(morning.town!.bread?.loaves ?? 0).toBe(0)
    const home = broughtIn(morning, { ann: packOf(["flour"]), bob: [] })
    const next = after(home, 1).town!
    expect(next.bread).toMatchObject({ loaves: BREAD.loaves })
    expect(innHas(next, "flour")).toBe(0)
  })

  it("has coffee with the bread of that day, and a second sack kept for the next", () => {
    const morning = after(dayAt(11, { chest: chestOf(["flour"]) }), 1)
    expect(morning.town!.bread).toMatchObject({ loaves: BREAD.loaves })
    const home = broughtIn(morning, {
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
    const home = broughtIn(morning, {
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
    const home = broughtIn(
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

describe("at the larder", () => {
  const larder = Object.values(innWorld.rooms)
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "larder")!
  const before = {
    x: middleOf(larder).x,
    y: larder.y - CONFIG.playerHalfSize - 1,
  }
  const packs = { ann: packOf(["wood", "food", "water"]), bob: [] }
  const at = withAt(withTown(begun(both), { packs }), before)

  it("has food and water put down that one carries, and nothing else", () => {
    expect(homeHudOf(innWorld, at, "ann")!.prompt).toEqual({ kind: "putDown" })
    const { town } = after(at, 1, { ann: pressing })
    expect(whatIn(town!.packs.ann)).toEqual(["wood"])
    // The inn has some of its own meanwhile.
    const { food, water } = after(at, 1).town!.stock
    expect(town!.stock).toMatchObject({ food: food + 1, water: water + 1 })
    expect(homeHudOf(innWorld, at, "bob")!.prompt?.kind).not.toBe("putDown")
  })

  it("comes before a box is fetched for breakfast", () => {
    const morning = atTime(at, MINUTES_PER_DAY + 8 * 60)
    expect(homeHudOf(innWorld, morning, "ann")!.prompt).toEqual({
      kind: "putDown",
    })
    expect(homeHudOf(innWorld, morning, "bob")!.prompt).toEqual({
      ...{ kind: "breakfast", does: "fetch" },
    })
  })
})
