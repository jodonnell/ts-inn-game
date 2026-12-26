import { expect, it } from "vitest"
import { isBedtime } from "@/src/sim/bedtime"
import { ordersIn } from "@/src/sim/breakfast"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { MENU } from "@/src/sim/menu"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import { tryMenu, type MenuTrial } from "@/src/sim/tryMenu"

/*
 * Games that begin with a kitchen, to try out what can be bought for it.
 */

const begun = (trial: MenuTrial) => {
  const state = tryMenu(world, { seed: 1, players: ["ann", "bob"] }, trial)
  expect(stateOf(state, world)).toBe(state)
  return state
}

it.each(["menu", "menu-supper"] as const)(
  "%s begins in a kitchen that makes everything, with an order on the wall",
  (trial) => {
    const state = begun(trial)
    expect(Object.keys(state.kitchen!.menu!).toSorted()).toEqual(
      MENU.toSorted(),
    )
    expect(ordersIn(state)).not.toEqual([])
    for (const { place, inBed } of state.players) {
      expect(roomAt(world, place)).toBe(world.kitchen)
      expect(inBed).toBeUndefined()
    }
  },
)

it("menu-shop begins in an evening with money for all of it, and only the kitchen", () => {
  const state = begun("menu-shop")
  expect(state.kitchen).toEqual({ opensOn: 1 })
  expect(isBedtime(state, CONFIG)).toBe(true)
  const prices = MENU.map((id) => CONFIG.menu[id].price)
  const all = prices.reduce((sum, price) => sum + price)
  expect(moneyOf(state)).toBeGreaterThanOrEqual(all)
})
