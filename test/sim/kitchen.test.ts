import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isBoardedUp, passageDoorOf } from "@/src/sim/doors"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { moneyOf } from "@/src/sim/money"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import { waresFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { placeOf } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * The kitchen, off the passage in front of the lobby: see kitchen.ts. It is shut with boards until the inn
 * has bought it.
 */

const DAY_BOUGHT = 2
const KITCHEN = world.kitchen!
const [door] = world.rooms[KITCHEN].doors
/** In the passage, right before its door, and in the lobby, before that of the passage. */
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]
const outside = placeOf(world.rooms, passageDoorOf(world)!.to)

const inn = (day: number, opensOn: number | null): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  kitchen: opensOn === null ? null : { opensOn },
  innOwns: opensOn === null ? [] : ["kitchen"],
  players: [
    {
      id: "ann",
      place: opensOn === null || opensOn > day ? outside : beforeDoor,
    },
  ],
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the kitchen", () => {
  it("is off the passage, with one door, and is no guest room", () => {
    expect(world.rooms[KITCHEN].doors).toHaveLength(1)
    expect(door.to.room).toBe(world.passage)
    expect(Object.keys(world.guestRooms)).not.toContain(KITCHEN)
  })

  it("is shut until it is bought, and until the day as which it opens", () => {
    const shut = [inn(DAY_BOUGHT, null), inn(DAY_BOUGHT, DAY_BOUGHT + 1)]
    for (const state of shut) {
      expect(stateOf(state, world)).toBe(state)
      expect(isKitchenOpen(state, CONFIG)).toBe(false)
      expect(isClosed(world, state, KITCHEN)).toBe(true)
      expect(isBoardedUp(world, state, door.id, CONFIG)).toBe(true)
      expect(tapOf(state)?.kind).not.toBe("door")
    }
  })

  it("opens like any other room from then on", () => {
    for (const later of [1, 2]) {
      const state = inn(DAY_BOUGHT + later, DAY_BOUGHT + 1)
      expect(stateOf(state, world)).toBe(state)
      expect(isKitchenOpen(state, CONFIG)).toBe(true)
      expect(isClosed(world, state, KITCHEN)).toBe(false)
      const { id } = door
      expect(tapOf(state)).toEqual({ kind: "door", door: id, opens: true })
    }
  })

  it("has nobody in it, nor its door open, before that", () => {
    const state = inn(DAY_BOUGHT, null)
    const place = world.rooms[KITCHEN].markers.entrance
    const inside = { ...state, players: [{ id: "ann", place }] }
    expect(stateOf(inside, world)).toBeNull()
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("is bought or not in all of a state, for the next day at the latest", () => {
    const bought = inn(DAY_BOUGHT, DAY_BOUGHT + 1)
    expect(stateOf({ ...bought, innOwns: [] }, world)).toBeNull()
    expect(stateOf({ ...bought, kitchen: null }, world)).toBeNull()
    expect(stateOf(inn(DAY_BOUGHT, DAY_BOUGHT + 2), world)).toBeNull()
  })
})

describe("buying the kitchen", () => {
  const { price } = CONFIG.innShop.kitchen
  const BUY = { ...NO_INPUT, choice: "kitchen" }
  /** The evening with everybody in the shop, and this much money. */
  const shopping = (money: number): GameState => {
    const { markers } = world.rooms["manager-room"]
    const places = [markers["by-bed"], markers["by-daybed"]]
    return {
      ...emptyInn(DAY_BOUGHT, 22 * HOUR),
      players: ["ann", "bob"].map((id, i) => ({
        ...{ id, place: places[i], inBed: DAY_BOUGHT, page: "shop", reads: 0 },
      })),
      payments: [
        {
          ...{ guest: "pat", room: "room-1", stars: 4 },
          ...{ amount: money, fullPrice: money, reasons: [], paidAt: 0 },
        },
      ],
    }
  }
  const step = (state: GameState, inputs: Inputs = {}) => {
    const next = frozenTick(world, state, inputs)
    expect(stateOf(next, world)).toBe(next)
    return next
  }

  it("costs more than anything else on sale that is of any use, but for the bar", () => {
    const { shop, innShop, repair } = CONFIG
    const { kitchen, bar: _, portrait: __, ...others } = innShop
    void [_, __]
    const prices = Object.values({ ...shop, ...others }).map(
      (each) => each.price,
    )
    for (const other of [...prices, ...repair.prices])
      expect(kitchen.price).toBeGreaterThan(other)
  })

  it("is paid once for all, also if two buy it at once", () => {
    const start = shopping(2 * price)
    const ways: Inputs[] = [
      ...[{ ann: BUY }, { bob: BUY }],
      { ann: BUY, bob: BUY },
    ]
    for (const inputs of ways) {
      const bought = step(start, inputs)
      expect(moneyOf(bought)).toBe(price)
      expect(bought.innOwns).toEqual(["kitchen"])
      expect(isKitchenOpen(bought, CONFIG)).toBe(false)
    }
    expect(step(shopping(price - 1), { ann: BUY }).kitchen).toBeNull()
  })

  it("has it open as the next day begins", () => {
    let state = step(shopping(price), { ann: BUY })
    const opens = (DAY_BOUGHT + 1) * DAY + CONFIG.newDay
    while (minutesOf(state) < opens) {
      expect(isKitchenOpen(state, CONFIG)).toBe(false)
      state = step(state)
    }
    expect(isKitchenOpen(state, CONFIG)).toBe(true)
  })

  it("isn't sold to an inn without one", () => {
    const [state, small] = [shopping(price), { ...world, kitchen: undefined }]
    const wares = waresFor(small, state, state.players[0], CONFIG)
    expect(wares.map(({ id }) => id)).not.toContain("kitchen")
  })
})
