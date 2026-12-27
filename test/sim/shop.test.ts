import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { bedIdOf, nextBed } from "@/src/sim/betterBeds"
import { CONFIG, type Config } from "@/src/sim/config"
import { changeExtra, extrasIn, NO_EXTRAS } from "@/src/sim/extras"
import { changeHire } from "@/src/sim/hiring"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import {
  innItemsIn,
  isBought,
  isWorthALook,
  itemsIn,
  leavesFor,
} from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { hasUpgrade } from "@/src/sim/upgrades"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, UP_ALL_NIGHT } from "./saturday"

const { price, percentFaster } = CONFIG.shop.runningShoes
const { price: machine } = CONFIG.innShop.bigCoffeeMachine
const { markers } = inn.rooms["manager-room"]
const BUY = { ...NO_INPUT, choice: "runningShoes" }
const BUY_MACHINE = { ...NO_INPUT, choice: "bigCoffeeMachine" }

/** The first evening, with everybody in the shop and this much money. */
const shopping = (money: number, ids = ["ann"], reads = 0): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  const night = at(fridayNight(inn, { players: ids }), DAY + 10)
  return {
    ...night,
    players: ids.map((id, index) => ({
      ...{ id, place: places[index], inBed: 0, page: "shop", reads },
    })),
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: money, fullPrice: money },
        ...{ reasons: [], paidAt: 0 },
      },
    ],
  }
}
const step = (
  state: GameState,
  inputs: Readonly<Record<string, PlayerInput>>,
) => {
  const next = frozenTick(inn, state, inputs, UP_ALL_NIGHT)
  expect(stateOf(next, inn)).toBe(next)
  return next
}
const askedIn = (state: GameState, id = "ann") => askedOf(inn, state, id)
/** The same once they can press something again. */
const rested = (start: GameState, id = "ann") => {
  let state = start
  while (askedIn(state, id)?.choices.length === 0) state = step(state, {})
  return state
}
const ALL_OWN = itemsIn(CONFIG)
const ALL_OF_INN = innItemsIn(CONFIG)
const ownedIn = ({ players }: GameState) => players.map(({ owns }) => owns)

describe("the shop", () => {
  it("comes after the mortgage, and holds the night up until they leave", () => {
    const start = shopping(1000)
    const players = start.players.map((each): Player => ({
      ...{ ...each, page: "mortgage" },
    }))
    const came = step(
      { ...start, players },
      { ann: { ...NO_INPUT, choice: "payMortgage" } },
    )
    expect(askedIn(came)).toMatchObject({ line: "shop", choices: [] })
    expect(isNight(came)).toBe(false)
    const left = step(rested(came), {
      ann: { ...NO_INPUT, choice: "goodNight" },
    })
    expect(askedIn(left)).toBeNull()
    expect(isNight(left)).toBe(true)
  })

  it("sells running shoes once to each, and has leaving marked first", () => {
    const start = shopping(3 * price)
    const choices = askedIn(start)?.choices
    expect(choices?.[0]).toBe("goodNight")
    expect(choices).toContain("runningShoes")
    const bought = rested(step(start, { ann: BUY }))
    expect(ownedIn(bought)).toEqual([["runningShoes"]])
    expect(moneyOf(bought)).toBe(2 * price)
    expect(askedIn(bought)?.choices).toContain("goodNight")
    expect(askedIn(bought)?.choices).not.toContain("runningShoes")
    expect(moneyOf(step(bought, { ann: BUY }))).toBe(2 * price)
  })

  it("sells nothing there isn't the money for, nor before it has opened", () => {
    const poor = shopping(price - 1)
    expect(askedIn(poor)?.choices).toContain("goodNight")
    expect(askedIn(poor)?.choices).not.toContain("runningShoes")
    expect(ownedIn(step(poor, { ann: BUY }))).toEqual([undefined])
    const early = shopping(price, ["ann"], 3)
    expect(ownedIn(step(early, { ann: BUY }))).toEqual([undefined])
  })

  it("sells to the first of two if there is only enough for one", () => {
    const both = { ann: BUY, bob: BUY }
    const one = step(shopping(price, ["ann", "bob"]), both)
    expect(ownedIn(one)).toEqual([["runningShoes"], undefined])
    expect(moneyOf(one)).toBe(0)
    const two = step(shopping(2 * price, ["ann", "bob"]), both)
    expect(ownedIn(two)).toEqual([["runningShoes"], ["runningShoes"]])
  })

  it("leaves them what they have bought overnight, and however long they are away", () => {
    let state = rested(step(shopping(price), { ann: BUY }))
    state = step(state, { ann: { ...NO_INPUT, choice: "goodNight" } })
    while (state.players[0].inBed !== undefined) state = step(state, {})
    expect(ownedIn(state)).toEqual([["runningShoes"]])
    for (const away of ["briefly", "forGood"] as const)
      state = step(state, { ann: { ...NO_INPUT, away } })
    expect(ownedIn(step(state, {}))).toEqual([["runningShoes"]])
  })
})

describe("a thing for the inn in the shop", () => {
  const IDS = ["ann", "bob"]
  it.each([[["ann"]], [IDS]])("is bought once for all of %o", (ids) => {
    const start = shopping(3 * machine, ids)
    for (const id of ids)
      expect(askedIn(start, id)?.choices).toContain("bigCoffeeMachine")
    const bought = step(start, { [ids.at(-1)!]: BUY_MACHINE })
    expect(moneyOf(bought)).toBe(2 * machine)
    // It is nobody's own.
    expect(ownedIn(bought)).toEqual(ids.map(() => undefined))
    for (const id of ids) {
      const state = rested(bought, id)
      expect(askedIn(state, id)?.choices).toContain("goodNight")
      expect(askedIn(state, id)?.choices).not.toContain("bigCoffeeMachine")
      expect(moneyOf(step(state, { [id]: BUY_MACHINE }))).toBe(2 * machine)
    }
  })

  it("is paid once if two buy it at the same moment", () => {
    const both = { ann: BUY_MACHINE, bob: BUY_MACHINE }
    const bought = step(shopping(3 * machine, IDS), both)
    expect(moneyOf(bought)).toBe(2 * machine)
  })

  it("brings more sheets and towels to their shelves if it is linen, once", () => {
    const { price: costs, spares } = CONFIG.innShop.spareLinen
    const buy = { ...NO_INPUT, choice: "spareLinen" }
    const start = shopping(3 * costs, IDS)
    // Some of the others are about: they are in the dryer.
    const dryer = { sheets: 1, towels: 1, until: 0 }
    const shelves = { sheets: 1, towels: 0 }
    const state: GameState = {
      ...start,
      laundry: { ...start.laundry, ...shelves, dryer },
    }
    const bought = step(state, { ann: buy, bob: buy })
    expect(moneyOf(bought)).toBe(2 * costs)
    const more = spares - CONFIG.linen.spares
    expect(more).toBeGreaterThan(0)
    expect(bought.laundry).toEqual({
      ...{ ...state.laundry, sheets: 1 + more, towels: more },
    })
    expect(stateOf(bought, inn)).toBe(bought)
  })

  it("isn't sold without the money, nor before the shop has opened", () => {
    const poor = shopping(machine - 1)
    expect(askedIn(poor)?.choices).toContain("goodNight")
    expect(askedIn(poor)?.choices).not.toContain("bigCoffeeMachine")
    expect(moneyOf(step(poor, { ann: BUY_MACHINE }))).toBe(machine - 1)
    const early = shopping(machine, ["ann"], 3)
    expect(moneyOf(step(early, { ann: BUY_MACHINE }))).toBe(machine)
  })

  it("leaves the shoes of who buys those in the same step", () => {
    const start = shopping(machine + price, IDS)
    const bought = step(start, { ann: BUY_MACHINE, bob: BUY })
    expect(moneyOf(bought)).toBe(0)
    expect(ownedIn(bought)).toEqual([undefined, ["runningShoes"]])
  })

  it("holds back all in the shop for a moment, as another may be about to press for it", () => {
    const bought = step(shopping(3 * machine, IDS), { ann: BUY_MACHINE })
    for (const id of IDS) {
      const pressed = step(bought, {
        [id]: { ...NO_INPUT, choice: "goodNight" },
      })
      expect(pressed.players.find((each) => each.id === id)?.page).toBe("shop")
    }
  })
})

describe("the shelves of the shop", () => {
  const { firstDay } = CONFIG.maid
  const { perPage } = CONFIG.shelf
  /** So many more things for the inn that there are some for a third page. */
  const more = Array.from({ length: 2 * perPage }, (_, i) => `thing-${i}`)
  const things = more.map((name) => [name, { price: machine, holds: 1 }])
  const full: Config = {
    ...CONFIG,
    innShop: { ...CONFIG.innShop, ...Object.fromEntries(things) },
  }
  /** One of the better beds is there, too: they come one after another. */
  const names = [...Object.keys(full.innShop), nextBed(inn, shopping(0))]
  const leavesIn = (state: GameState, id = "ann", config = CONFIG) =>
    leavesFor(
      inn,
      state,
      state.players.find((each) => each.id === id)!,
      config,
    )
  const shelvesIn = (state: GameState) => [
    ...new Set(leavesIn(state).map(({ shelf }) => shelf)),
  ]
  const onDay = (state: GameState, inBed: number): GameState => ({
    ...state,
    players: state.players.map((each) => ({ ...each, inBed })),
  })
  /** The shelves with something new for a player to pay for. */
  const lit = (state: GameState, id = "ann") => {
    const player = state.players.find((each) => each.id === id)!
    const news = leavesIn(state, id).filter(({ wares }) =>
      wares.some((ware) => isWorthALook(innWorld, state, player, ware, CONFIG)),
    )
    return [...new Set(news.map(({ shelf }) => shelf))]
  }

  it("are there once they have anything on them", () => {
    const start = shopping(0)
    expect(shelvesIn(start)).toEqual(["own", "inn"])
    // Once there is a wing to build too
    const later = Math.max(firstDay, CONFIG.wing.firstEvening)
    expect(shelvesIn(onDay(start, later))).toEqual([
      ...["own", "inn", "extra", "repair"],
    ])
    const [first] = Object.keys(inn.guestRooms)
    const closed = { ...start, closedRooms: [first] }
    expect(shelvesIn(closed)).toEqual(["own", "inn", "repair"])
    expect(shelvesIn({ ...closed, reopensOn: { [first]: 1 } })).toEqual([
      "own",
      "inn",
    ])
  })

  it("go on on more pages, with all of it on one of them", () => {
    const leaves = leavesIn(shopping(0), "ann", full).filter(
      ({ shelf }) => shelf === "inn",
    )
    expect(leaves).toHaveLength(Math.ceil(names.length / perPage))
    expect(leaves.length).toBeGreaterThan(2)
    for (const { wares } of leaves.slice(0, -1))
      expect(wares).toHaveLength(perPage)
    const ids = leaves.flatMap(({ wares }) => wares.map(({ id }) => id))
    expect(new Set(ids)).toEqual(new Set(names))
  })

  it("have what is cheapest first, also if the prices are listed in no order", () => {
    const { runningShoes, ...others } = CONFIG.shop
    const config: Config = { ...CONFIG, shop: { runningShoes, ...others } }
    for (const kind of ["own", "inn"] as const) {
      const prices = leavesIn(shopping(0), "ann", config)
        .flatMap(({ wares }) => wares)
        .flatMap((ware) => (ware.kind === kind ? [ware.price] : []))
      expect(prices.length).toBeGreaterThan(2)
      expect(prices).toEqual(prices.toSorted((one, other) => one - other))
    }
  })

  it("have what is bought after all that isn't, each player their own", () => {
    const owned: GameState = {
      ...shopping(0, ["ann", "bob"]),
      innOwns: ["bigCoffeeMachine"],
    }
    const wares = leavesIn(owned, "ann", full)
      .filter(({ shelf }) => shelf === "inn")
      .flatMap((leaf) => leaf.wares)
    expect(wares).toHaveLength(names.length)
    expect(wares.filter(isBought)).toEqual([wares.at(-1)])
    const start = shopping(price, ["ann", "bob"])
    const bought = step(start, { ann: BUY })
    const isOwned = (id: string) =>
      leavesIn(bought, id)
        .filter(({ shelf }) => shelf === "own")
        .flatMap(({ wares }) => wares.map(isBought))
    expect(isOwned("ann").filter(Boolean)).toHaveLength(1)
    expect(isOwned("ann").at(-1)).toBe(true)
    expect(isOwned("bob")).not.toContain(true)
  })

  it("are worth a look with something on them that the money is enough for", () => {
    const { shop, innShop } = CONFIG
    for (const [shelf, things] of [
      ["own", Object.values(shop)],
      ["inn", Object.values(innShop)],
    ] as const) {
      const cheapest = Math.min(...things.map(({ price }) => price))
      expect(lit(shopping(cheapest - 1))).not.toContain(shelf)
      expect(lit(shopping(cheapest))).toContain(shelf)
    }
    const rich = shopping(price, ["ann", "bob"])
    const [ann, bob] = rich.players
    const equipped = { ...rich, players: [{ ...ann, owns: ALL_OWN }, bob] }
    expect(lit(equipped, "ann")).toEqual(["inn"])
    expect(lit(equipped, "bob")).toEqual(["own", "inn"])
    const beds = Object.keys(inn.guestRooms).map(bedIdOf)
    const innOwns = [...ALL_OF_INN, ...beds]
    expect(lit({ ...equipped, innOwns }, "ann")).toEqual([])
  })

  it("are worth a look for what is paid by the day only on its first evening, until it is agreed on", () => {
    const first = onDay(shopping(0), firstDay)
    expect(lit(first)).toEqual(["extra"])
    const extras = extrasIn(CONFIG).reduce(
      (extras, id) => changeExtra({ extras }, id, firstDay),
      NO_EXTRAS,
    )
    // Lyle is still to be hired there, after all that is for Sally.
    expect(lit({ ...first, extras })).toEqual(["extra"])
    const handyman = changeHire(first, firstDay)
    expect(lit({ ...first, extras, handyman })).toEqual([])
    expect(lit(onDay(shopping(0), firstDay + 1))).toEqual([])
  })

  it("are all told to who is asked, page by page, also while nothing can be pressed", () => {
    const pagesOf = (reads: number) =>
      askedOf(inn, shopping(0, ["ann"], reads), "ann", full)?.leaves
    const leaves = leavesIn(shopping(0), "ann", full)
    expect(pagesOf(0)).toEqual(
      leaves.map(({ wares }) => wares.map(({ id }) => id)),
    )
    expect(pagesOf(1)).toEqual(pagesOf(0))
  })

  it("hold back all in the shop as one buys something for themselves, as there is less money for all", () => {
    const start = shopping(3 * price, ["ann", "bob"])
    const bought = step(start, { ann: BUY })
    for (const id of ["ann", "bob"]) {
      expect(askedIn(bought, id)?.choices).toEqual([])
      const pressed = step(bought, {
        [id]: { ...NO_INPUT, choice: "goodNight" },
      })
      expect(pressed.players.find((each) => each.id === id)?.page).toBe("shop")
      expect(askedIn(rested(bought, id), id)?.choices).toContain("goodNight")
    }
  })
})

describe.each(innItemsIn(CONFIG))("%s, as all that the inn can buy", (id) => {
  const { price } = CONFIG.innShop[id]
  const buy = { ...NO_INPUT, choice: id }

  it("costs its price, and is the inn's from then on", () => {
    const start = shopping(2 * price)
    expect(hasUpgrade(start, id)).toBe(false)
    const bought = step(start, { ann: buy })
    expect(hasUpgrade(bought, id)).toBe(true)
    expect(moneyOf(bought)).toBe(price)
    expect(moneyOf(step(bought, { ann: buy }))).toBe(price)
  })

  it("isn't sold for less", () => {
    const poor = step(shopping(price - 1), { ann: buy })
    expect(hasUpgrade(poor, id)).toBe(false)
  })

  it("is there again in a game that was saved", () => {
    const night = at(fridayNight(innWorld, { players: ["ann"] }), DAY + 10)
    const kitchen = id === "kitchen" ? { opensOn: 1 } : null
    const state: GameState = {
      ...{ ...night, innOwns: [id], kitchen },
      ...(id === "bar" && { bar: { opensOn: 1 } }),
    }
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.innOwns).toEqual([id])
  })
})

describe("running shoes", () => {
  const place = inn.rooms.hallway.markers["room-2-door"]
  /** How far a step takes somebody there. */
  const cameIn = (owns: Player["owns"], input: Partial<PlayerInput>) => {
    const night = fridayNight(inn, { players: ["ann"] })
    const ann = { id: "ann", place, ...(owns && { owns }) }
    const [next] = frozenTick(
      inn,
      { ...night, players: [ann], guests: [] },
      { ann: { ...NO_INPUT, moveX: 1, ...input } },
      UP_ALL_NIGHT,
    ).players
    return Math.hypot(next.place.x - place.x, next.place.y - place.y)
  }

  it.each<[string, Partial<PlayerInput>]>([
    ["walk", {}],
    ["run", { runs: true }],
  ])("have who wears them %s that much faster", (_, input) => {
    const usual = cameIn(undefined, input)
    expect(cameIn(["runningShoes"], input) / usual).toBeCloseTo(
      ...([1 + percentFaster / 100, 2] as const),
    )
  })
})
