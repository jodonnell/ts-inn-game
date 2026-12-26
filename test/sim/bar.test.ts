import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isBarOpen } from "@/src/sim/bar"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { barDoorOf, isBoardedUp, passageDoorOf } from "@/src/sim/doors"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import { waresFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * The bar, off the passage in front of the lobby, as the inn buys it: see bar.ts. What goes
 * on there is in barEvening.test.ts.
 */

const DAY_BOUGHT = 2
const BAR = world.bar!
const door = barDoorOf(world)!
/** In the passage, right before its door */
const beforeDoor = world.rooms[door.to.room].markers[door.to.marker]

const inn = (day: number, opensOn?: number): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  // The passage is open anyway, for somebody to stand there.
  ...{ kitchen: { opensOn: 0 }, innOwns: ["kitchen"] },
  ...(opensOn !== undefined && {
    ...{ bar: { opensOn }, innOwns: ["kitchen", "bar"] },
  }),
  players: [{ id: "ann", place: beforeDoor }],
})
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap

describe("the bar", () => {
  it("is off the passage, with one door, and is no guest room", () => {
    expect(world.rooms[BAR].doors).toHaveLength(1)
    expect(door.to.room).toBe(world.passage)
    expect(Object.keys(world.guestRooms)).not.toContain(BAR)
  })

  it("is shut until it is bought, and until the day as which it opens", () => {
    for (const state of [inn(DAY_BOUGHT), inn(DAY_BOUGHT, DAY_BOUGHT + 1)]) {
      expect(stateOf(state, world)).toBe(state)
      expect(isBarOpen(state, CONFIG)).toBe(false)
      expect(isClosed(world, state, BAR)).toBe(true)
      expect(isBoardedUp(world, state, door.id, CONFIG)).toBe(true)
      expect(tapOf(state)?.kind).not.toBe("door")
    }
  })

  it("opens like any other room from then on", () => {
    for (const later of [1, 2]) {
      const state = inn(DAY_BOUGHT + later, DAY_BOUGHT + 1)
      expect(stateOf(state, world)).toBe(state)
      expect(isBarOpen(state, CONFIG)).toBe(true)
      expect(isClosed(world, state, BAR)).toBe(false)
      const { id } = door
      expect(tapOf(state)).toEqual({ kind: "door", door: id, opens: true })
    }
  })

  it("opens the passage by itself, with the kitchen still shut", () => {
    const state: GameState = {
      ...inn(DAY_BOUGHT, DAY_BOUGHT),
      ...{ kitchen: null, innOwns: ["bar"] },
    }
    expect(stateOf(state, world)).toBe(state)
    expect(isClosed(world, state, world.passage!)).toBe(false)
    expect(isClosed(world, state, world.kitchen!)).toBe(true)
    const { id } = passageDoorOf(world)!
    expect(isBoardedUp(world, state, id, CONFIG)).toBe(false)
  })

  it("has nobody in it, nor its door open, before that", () => {
    const state = inn(DAY_BOUGHT)
    const place = world.rooms[BAR].markers.entrance
    const inside = { ...state, players: [{ id: "ann", place }] }
    expect(stateOf(inside, world)).toBeNull()
    const doors = { ...state.doors, [door.id]: true }
    expect(stateOf({ ...state, doors }, world)).toBeNull()
  })

  it("is bought or not in all of a state, for the next day at the latest", () => {
    const { bar: _, ...without } = inn(DAY_BOUGHT, DAY_BOUGHT + 1)
    void _
    expect(stateOf(without, world)).toBeNull()
    const bought = inn(DAY_BOUGHT, DAY_BOUGHT + 1)
    expect(stateOf({ ...bought, innOwns: ["kitchen"] }, world)).toBeNull()
    expect(stateOf(inn(DAY_BOUGHT, DAY_BOUGHT + 2), world)).toBeNull()
  })
})

describe("buying the bar", () => {
  const { price } = CONFIG.innShop.bar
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
  const BUY = { ...NO_INPUT, choice: "bar" }
  const step = (state: GameState, inputs: Inputs = {}) =>
    frozenTick(world, state, inputs)

  it("costs a bit more than the kitchen", () => {
    expect(price).toBeGreaterThan(CONFIG.innShop.kitchen.price)
  })

  it("is paid once for all, also if two buy it at once", () => {
    const next = step(shopping(2 * price), { ann: BUY, bob: BUY })
    expect(stateOf(next, world)).toBe(next)
    expect(moneyOf(next)).toBe(price)
    expect(next.innOwns).toEqual(["bar"])
    expect(next.bar).toEqual({ opensOn: DAY_BOUGHT + 1 })
    expect(next.kitchen).toBeNull()
  })

  it("isn't sold for less", () => {
    expect(step(shopping(price - 1), { ann: BUY }).bar).toBeUndefined()
  })

  it("is open once they wake up, and in a game that was saved", () => {
    let state = step(shopping(price), { ann: BUY })
    while (minutesOf(state) < (DAY_BOUGHT + 1) * DAY + 7 * HOUR)
      state = step(state)
    expect(isBarOpen(state, CONFIG)).toBe(true)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })

  it("isn't on sale in an inn with no room for it", () => {
    const { bar: _, ...without } = world
    void _
    const state = shopping(price)
    const wares = waresFor(without, state, state.players[0], CONFIG)
    expect(wares.map(({ id }) => id)).not.toContain("bar")
  })
})
