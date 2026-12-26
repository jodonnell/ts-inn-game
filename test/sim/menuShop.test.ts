import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { hasOnMenu, isOnMenu, MENU } from "@/src/sim/menu"
import { moneyOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld as inn } from "@/src/sim/rooms"
import { isWorthALook, leavesFor, menuWareOf } from "@/src/sim/shop"
import type { GameState, Kitchen, MenuId } from "@/src/sim/state"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

/* The tree in the evening's shop on which the kitchen gets more to make: see menu.ts. */

const { markers } = inn.rooms["manager-room"]
const first = MENU.filter((id) => CONFIG.menu[id].after === null)
const [juice] = first

/** The first evening, with somebody in the shop who has this much money. */
const shopping = (
  money: number,
  kitchen: Kitchen | null = { opensOn: 0 },
): GameState => {
  const night = at(fridayNight(inn), DAY + 10)
  return {
    ...night,
    innOwns: kitchen ? ["kitchen"] : [],
    kitchen,
    players: [
      {
        ...{ id: "ann", place: markers["by-bed"], inBed: 0 },
        ...{ page: "shop", reads: 0 },
      },
    ],
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: money, fullPrice: money, reasons: [], paidAt: 0 },
      },
    ],
  }
}
const treeIn = (state: GameState) =>
  leavesFor(inn, state, state.players[0], CONFIG).filter(
    ({ shelf }) => shelf === "menu",
  )
const buy = (state: GameState, id: MenuId) => {
  const input = { ...NO_INPUT, choice: menuWareOf(id) }
  const next = frozenTick(inn, state, { ann: input })
  expect(stateOf(next, inn)).toBe(next)
  return next
}
/** With everything that has to be bought before something. */
const before = (id: MenuId): Kitchen["menu"] => {
  const { after } = CONFIG.menu[id]
  return after === null ? {} : { ...before(after), [after]: 0 }
}

describe("the menu in the shop", () => {
  it("is on one page of its own, whole, once the inn has the kitchen", () => {
    expect(treeIn(shopping(1000, null))).toEqual([])
    const pages = treeIn(shopping(1000))
    expect(pages).toHaveLength(1)
    const [{ wares }] = pages
    expect(wares.map(({ id }) => id)).toEqual(MENU.map(menuWareOf))
    // It stays there with all of it bought.
    const all = Object.fromEntries(MENU.map((id) => [id, 0]))
    const [full] = treeIn(shopping(1000, { opensOn: 0, menu: all }))
    expect(full.wares).toHaveLength(MENU.length)
  })

  it.each(MENU)(
    "sells %s for the next day, once what is before it is",
    (id) => {
      const { price, after } = CONFIG.menu[id]
      const ready = { opensOn: 0, menu: before(id) }
      const start = shopping(price, ready)
      expect(askedOf(inn, start, "ann")!.choices).toContain(menuWareOf(id))
      const bought = buy(start, id)
      expect(moneyOf(bought)).toBe(0)
      expect(hasOnMenu(bought.kitchen!, id)).toBe(true)
      const day = start.players[0].inBed!
      expect(isOnMenu(bought.kitchen!, id, day)).toBe(false)
      expect(isOnMenu(bought.kitchen!, id, day + 1)).toBe(true)
      // It isn't sold twice, or for less, or before its time.
      const again = { ...bought, payments: shopping(3 * price).payments }
      expect(moneyOf(buy(again, id))).toBe(moneyOf(again))
      expect(moneyOf(buy(shopping(price - 1, ready), id))).toBe(price - 1)
      if (after === null) return
      const early = shopping(price)
      expect(hasOnMenu(buy(early, id).kitchen!, id)).toBe(false)
    },
  )

  it("is worth a look while there is money for something on it", () => {
    const { price } = CONFIG.menu[juice]
    const isNews = (state: GameState) =>
      treeIn(state)[0].wares.some((ware) =>
        isWorthALook(inn, state, state.players[0], ware, CONFIG),
      )
    expect(isNews(shopping(price))).toBe(true)
    expect(isNews(shopping(1))).toBe(false)
  })
})
