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

const begun = (trial: MenuTrial, seed = 1) => {
  const state = tryMenu(world, { seed, players: ["ann", "bob"] }, trial)
  expect(stateOf(state, world)).toBe(state)
  return state
}

it.each(["menu", "menu-supper"] as const)(
  "%s begins in a kitchen that makes everything, with orders on the wall in some games",
  (trial) => {
    // Not in all of them, as guests may be out, or want nothing.
    const states = [1, 2, 3, 4, 5, 6, 7].map((seed) => begun(trial, seed))
    expect(states.flatMap(ordersIn)).not.toEqual([])
    for (const { kitchen, players } of states) {
      expect(Object.keys(kitchen!.menu!).toSorted()).toEqual(MENU.toSorted())
      for (const { place, inBed } of players) {
        expect(roomAt(world, place)).toBe(world.kitchen)
        expect(inBed).toBeUndefined()
      }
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
