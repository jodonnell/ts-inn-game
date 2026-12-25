import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { moneyOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { innItemsIn } from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { hasUpgrade } from "@/src/sim/upgrades"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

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
  const next = frozenTick(inn, state, inputs)
  expect(stateOf(next, inn)).toBe(next)
  return next
}
const askedIn = (state: GameState, id = "ann") => askedOf(inn, state, id)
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
    expect(askedIn(came)).toEqual({ line: "shop", choices: [] })
    expect(isNight(came)).toBe(false)
    let open = came
    while (askedIn(open)?.choices.length === 0) open = step(open, {})
    const left = step(open, { ann: { ...NO_INPUT, choice: "goodNight" } })
    expect(askedIn(left)).toBeNull()
    expect(isNight(left)).toBe(true)
  })

  it("sells running shoes once to each, and has leaving marked first", () => {
    const start = shopping(3 * price)
    const choices = askedIn(start)?.choices
    expect(choices?.[0]).toBe("goodNight")
    expect(choices).toContain("runningShoes")
    const bought = step(start, { ann: BUY })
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
    let state = step(shopping(price), { ann: BUY })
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
  const rested = (start: GameState, id: string) => {
    let state = start
    while (askedIn(state, id)?.choices.length === 0) state = step(state, {})
    return state
  }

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
    const state: GameState = { ...night, innOwns: [id] }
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
