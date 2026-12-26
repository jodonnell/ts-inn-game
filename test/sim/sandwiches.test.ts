import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { trayOf, type KitchenPiece } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { coursesOf } from "@/src/sim/recipes"
import { FILLINGS } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import { stepBreakfast } from "@/src/sim/breakfast"
import { MINUTES_PER_DAY as DAY, stepsIn } from "@/src/sim/clock"
import type { Breakfast, Filling, GameState, Tray } from "@/src/sim/state"
import { by, HUNGRY, inKitchen, inn, MORNING, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * Sandwiches, which are made on a tray of what their slip shows: see cooking.ts.
 */

const menu = { soup: 1, sandwiches: 1 }
const HELD = { kind: "carried", by: "ann" } as const
const at = (
  piece: KitchenPiece,
  tray: Pick<Tray, "sandwich" | "fillings"> | null = {},
): GameState => {
  const state = inKitchen({ ann: by(piece) })
  const since = tray?.sandwich ? { since: state.step } : {}
  return {
    ...state,
    kitchen: { opensOn: 1, menu },
    trays: tray ? { "breakfast-tray-1": { ...HELD, ...since, ...tray } } : {},
  }
}
const tapIn = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG).tap
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const onTray = (state: GameState) => trayOf(state, "ann")![1]

describe("a sandwich", () => {
  it("is made of one thing after another, with a tray in hand", () => {
    const one = press(at("ham"))
    expect(onTray(one)).toMatchObject({ sandwich: "good", fillings: ["ham"] })
    // One tap too many there takes nothing from the bowl beside it.
    expect(tapIn(one)).toEqual({ kind: "isInAlready", filling: "ham" })
    expect(onTray(press(one))).toEqual(onTray(one))
    const two = press(at("tomato", { sandwich: "good", fillings: ["ham"] }))
    expect(new Set(onTray(two).fillings)).toEqual(new Set(["ham", "tomato"]))
  })

  it("asks for a tray first, and is only made once it is bought", () => {
    expect(tapIn(at("cheese", null))).toEqual({
      ...{ kind: "trayFirst", filling: "cheese" },
    })
    for (const tray of [null, {}]) {
      const state = at("cheese", tray)
      const bare = { ...state, kitchen: { opensOn: 1, menu: { soup: 1 } } }
      expect(tapIn(bare) ?? {}).not.toHaveProperty("filling")
    }
  })

  it("goes in the trash with all that is in it", () => {
    const wrong = at("trash", { sandwich: "good", fillings: ["ham", "cheese"] })
    expect(onTray(press(wrong))).toEqual(HELD)
  })

  it("has to be just what they wanted", () => {
    const order: Breakfast = {
      ...{ what: ["sandwich"], fillings: ["ham", "cheese"], by: 1 },
    }
    const is = (...fillings: Filling[]) =>
      isOrderOn(order, { ...HELD, since: 1, sandwich: "good", fillings })
    expect(is("cheese", "ham")).toBe(true)
    expect(is("ham")).toBe(false)
    expect(is("ham", "tomato")).toBe(false)
    expect(is("ham", "cheese", "tomato")).toBe(false)
  })

  it("is ordered with two or three things in it, each now and then", () => {
    const { orders } = CONFIG.supper
    const config = {
      ...HUNGRY,
      menu: { ...CONFIG.menu, soup: { ...CONFIG.menu.soup, supper: 100 } },
    }
    const seen = new Set<string>()
    const start = inn(MORNING * DAY + orders.from, { decided: MORNING })
    const [guest] = start.guests
    const guests = Array.from({ length: 12 }, (_, i) => ({
      ...{ ...guest, id: `guest-${i}` },
    }))
    const state = { ...start, guests, kitchen: { opensOn: 1, menu } }
    for (let i = 0; i < stepsIn(orders.to - orders.from, CONFIG); i += 1) {
      const now = { ...state, step: start.step + i }
      for (const { breakfast } of stepBreakfast(guests, now, config)) {
        if (!breakfast) continue
        const { what, fillings } = breakfast
        const has = coursesOf(what).includes("sandwich")
        expect(fillings !== undefined).toBe(has)
        if (fillings) seen.add(fillings.join())
      }
    }
    expect(seen.size).toBeGreaterThan(2)
    for (const each of seen) {
      expect(each.split(",").length).toBeGreaterThanOrEqual(2)
      expect(FILLINGS).toEqual(expect.arrayContaining(each.split(",")))
    }
  })

  it("is refused in a state without anything in it", () => {
    const fine = at("ham", { sandwich: "good", fillings: ["ham"] })
    expect(stateOf(fine, world)).toBe(fine)
    expect(stateOf(at("ham", { sandwich: "good" }), world)).toBeNull()
    expect(stateOf(at("ham", { fillings: ["ham"] }), world)).toBeNull()
  })
})
