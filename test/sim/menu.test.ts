import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { coursesOn, isOnMenu, MENU } from "@/src/sim/menu"
import { coursesOf, COURSES } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { EVENING, evening, MORNING, step } from "./breakfastTime"

/*
 * What can be bought for the menu, and what guests order once it is on it: see menu.ts.
 */

const { recipes, menu } = CONFIG
type Menu = NonNullable<NonNullable<GameState["kitchen"]>["menu"]>

const withMenu = (state: GameState, menu: Menu): GameState => ({
  ...state,
  kitchen: { ...state.kitchen!, menu },
})
/** All that is ordered in many evenings, each of them another by chance. */
const orderedWith = (menu: Menu, change: Partial<Guest> = {}, many = 80) =>
  Array.from({ length: many }, (_, i) => {
    const start = withMenu(evening(change), menu)
    const { guests } = step({ ...start, step: start.step + i }, {}, CONFIG)
    return guests.flatMap(({ breakfast }) => breakfast ?? [])
  }).flat()

describe("the menu", () => {
  it("has each thing on it after another, or right after the kitchen", () => {
    for (const id of MENU) {
      const { after, price } = menu[id]
      expect(price).toBeGreaterThan(0)
      if (after === null) continue
      // Listed before it, so that nothing comes after itself.
      expect(MENU.indexOf(after)).toBeLessThan(MENU.indexOf(id))
      expect(price).toBeGreaterThan(menu[after].price)
    }
  })

  it("is toast and eggs in a kitchen of before there was one", () => {
    const courses = coursesOn({}, MORNING, CONFIG)
    expect(courses).toEqual(["toast", "eggs"])
    const ordered = orderedWith({}).flatMap(({ what }) => coursesOf(what))
    expect(new Set(ordered)).toEqual(new Set(["toast", "eggs"]))
  })

  it("has what is bought on it from the next day on", () => {
    const kitchen = { opensOn: 1, menu: { juice: MORNING } }
    expect(isOnMenu(kitchen, "juice", EVENING)).toBe(false)
    expect(isOnMenu(kitchen, "juice", MORNING)).toBe(true)
    expect(coursesOn(kitchen, EVENING, CONFIG)).not.toContain("juice")
    expect(coursesOn(kitchen, MORNING, CONFIG)).toContain("juice")
  })

  it("is saved, and is only what there is, each after what it comes after", () => {
    const state = withMenu(evening(), { juice: MORNING })
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
    const wrong = [{ gold: 1 }, { juice: MORNING + 1 }, { juice: -1 }]
    for (const menu of wrong)
      expect(stateOf(withMenu(state, menu as Menu), world)).toBeNull()
  })
})

describe("orders of what is on the menu", () => {
  const ALL = Object.fromEntries(MENU.map((id) => [id, MORNING])) as Menu

  it("have all of it in them, and nothing that isn't on it by the morning", () => {
    const breakfasts = COURSES.filter(
      (course) => recipes[course].meal === "breakfast",
    )
    const ordered = (menu: Menu) =>
      new Set(orderedWith(menu, {}, 300).flatMap(({ what }) => coursesOf(what)))
    expect(ordered(ALL)).toEqual(new Set(breakfasts))
    expect(ordered({})).toEqual(new Set(["toast", "eggs"]))
  })

  it("are more, and more on one tray", () => {
    const [few, many] = [orderedWith({}), orderedWith(ALL)]
    expect(many.length).toBeGreaterThan(few.length)
    const onTray = (orders: typeof few) =>
      orders.reduce((sum, { what }) => sum + coursesOf(what).length, 0) /
      orders.length
    expect(onTray(many)).toBeGreaterThan(onTray(few))
  })

  it("have what somebody loves in them far more often", () => {
    const share = (change: Partial<Guest>) => {
      const all = orderedWith({ juice: MORNING }, change)
      const its = all.filter(({ what }) => coursesOf(what).includes("juice"))
      return its.length / all.length
    }
    expect(share({ personality: "hurried" })).toBeGreaterThan(
      1.3 * share({ personality: "ordinary", trait: "ordinary" }),
    )
  })
})
