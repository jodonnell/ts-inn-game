import { expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { cupsHeld } from "@/src/sim/pot"
import { innWorld as world } from "@/src/sim/rooms"
import { innItemsIn } from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { cupsIn, isMade, MACHINE, withCups } from "./coffeeTime"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"
import { PRESS } from "./states"

/*
 * The bigger coffee machine, once the inn has bought it: see shop.ts and pot.ts.
 */

const EVENING = 1
const { holds } = CONFIG.coffee
const { price, holds: more } = CONFIG.innShop.bigCoffeeMachine
const machine = world.rooms.lobby.fixtures.find(({ id }) => id === MACHINE)!
const BUY = { ann: { ...NO_INPUT, choice: "bigCoffeeMachine" } }

const step = (state: GameState, inputs: Inputs = {}) => {
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}
/** Ann is in the shop, and Bob by the machine in the lobby with so many cups in it. */
const evening = (cups: number): GameState => {
  const ann: Player = {
    ...{ id: "ann", place: world.rooms["manager-room"].markers["by-bed"] },
    ...{ inBed: EVENING, page: "shop", reads: 0 },
  }
  return {
    ...withCups(emptyInn(EVENING, 22 * HOUR), cups),
    players: [ann, { id: "bob", place: world.coffee!.beside }],
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: price, fullPrice: price },
        ...{ reasons: [], paidAt: 0 },
      },
    ],
  }
}
/** Bob holds E until there is coffee. */
const makeCoffee = (start: GameState) => {
  let state = step(start, { bob: PRESS })
  const most = machine.workSteps + CONFIG.tapSteps
  for (let i = 0; i < most && !isMade(state); i += 1)
    state = step(state, { bob: { ...NO_INPUT, interactHeld: true } })
  return step(state)
}

it("holds more cups than the old one from the next pot on, whoever makes it", () => {
  expect(more).toBeGreaterThan(holds)
  expect(cupsIn(makeCoffee(evening(0)))).toBe(holds)
  let state = makeCoffee(step(evening(0), BUY))
  for (let left = more; left > 0; left -= 1) {
    expect(cupsIn(state)).toBe(left)
    state = { ...step(step(state, { bob: PRESS })), cups: {} }
  }
  expect(isMade(state)).toBe(false)
})

it("has no more in it than before until then", () => {
  const bought = step(evening(holds), BUY)
  expect(cupsIn(bought)).toBe(holds)
  expect(cupsIn(step(bought, { bob: PRESS }))).toBe(holds - 1)
})

it("takes back a cup for which the old one had no room", () => {
  const cups = { "cup-1": { kind: "carried", by: "bob" } } as const
  const back = (state: GameState) =>
    cupsIn(step(step({ ...state, cups }, { bob: PRESS })))
  expect(back(evening(holds))).toBe(holds)
  expect(back(step(evening(holds), BUY))).toBe(holds + 1)
})

it("is the only thing for the inn that changes how many it holds", () => {
  for (const id of innItemsIn(CONFIG))
    expect(cupsHeld({ innOwns: [id] }, CONFIG), id).toBe(
      id === "bigCoffeeMachine" ? more : holds,
    )
})

it("is the inn's for good, and is empty each morning too", () => {
  let state: GameState = {
    ...step(evening(holds), BUY),
    ...UP_ALL_NIGHT,
  }
  const { innOwns } = state
  while (minutesOf(state) < (EVENING + 1) * DAY + CONFIG.newDay + 1)
    state = step(state)
  expect(isMade(state)).toBe(false)
  expect(state.innOwns).toEqual(innOwns)
  expect(cupsIn(makeCoffee(state))).toBe(more)
})
