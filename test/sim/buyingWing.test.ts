import { expect, it } from "vitest"
import { inputIn } from "../session/ofInn"
import { stateOf } from "@/src/sim/check"
import { weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { leavesFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { worldOf } from "@/src/sim/wings"
import { frozenTick } from "./frozen"
import { wing, WING } from "./grownInn"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf, QUIET_DAYS } from "./saturday"
import { tick } from "@/src/sim/tick"

/* The first wing is bought in the shop, and takes days to build: see wings.ts. */

const { price, buildDays, firstEvening } = CONFIG.wing
const DAY_BOUGHT = firstEvening
const ID = `wing:${WING}`
const BUY = { ...NO_INPUT, choice: ID }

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
const onShelf = (state: GameState) =>
  leavesFor(world, state, state.players[0], CONFIG)
    .filter(({ shelf }) => shelf === "repair")
    .flatMap(({ wares }) => wares.map(({ id }) => id))

it("is on the shelf for repairs, until it is bought", () => {
  const start = shopping(price)
  expect(onShelf(start)).toEqual([ID])
  expect(onShelf(step(start, { ann: BUY }))).toEqual([])
})

it("isn't sold before Monday, as the first days have enough to them", () => {
  const start = shopping(price)
  const onDay = (inBed: number) => ({
    ...start,
    players: start.players.map((each) => ({ ...each, inBed })),
  })
  expect(weekdayOf(firstEvening)).toBe("monday")
  expect(onShelf(onDay(firstEvening - 1))).toEqual([])
  expect(onShelf(onDay(firstEvening))).toEqual([ID])
})

it("is paid once for all, also if two buy it at once", () => {
  const start = shopping(2 * price)
  const opensOn = DAY_BOUGHT + 1 + buildDays
  const ways: Inputs[] = [{ ann: BUY }, { bob: BUY }, { ann: BUY, bob: BUY }]
  for (const inputs of ways) {
    const bought = step(start, inputs)
    expect(moneyOf(bought)).toBe(price)
    expect(bought.wings).toEqual({ [WING]: { opensOn } })
  }
  expect(step(shopping(price - 1), { ann: BUY }).wings).toBeUndefined()
})

it("can be picked in a friend's window", () => {
  const message = { kind: "input", number: 1, input: BUY }
  expect(inputIn(message)?.input.choice).toBe(ID)
})

it("is open once the days of building are over, and not before", () => {
  let state = step(shopping(price), { ann: BUY })
  const opens = (DAY_BOUGHT + 1 + buildDays) * DAY + CONFIG.newDay
  // The players look on from their beds, as if they were away.
  state = { ...state, players: [] }
  const isOpen = () => worldOf(world, state) !== world
  while (minutesOf(state) < opens) {
    expect(isOpen()).toBe(false)
    state = tick(world, state, {}, QUIET_DAYS)
  }
  expect(isOpen()).toBe(true)
  expect(state.closedRooms).toEqual(wing.boardedUp)
})
