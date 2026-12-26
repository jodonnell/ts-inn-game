import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { coursesOf, COURSES, priceOf } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import type { Dish } from "@/src/sim/state"
import { EATER, eaterIn, KITCHEN, MORNING, waiting } from "./breakfastTime"
import { DAY, HOUR } from "./saturday"
import { withGuest } from "./states"

/*
 * The one table of all meals: see recipes.ts.
 */

const { recipes } = CONFIG

describe("the table of recipes", () => {
  it("has each meal made on something that is in the kitchen", () => {
    const kinds = world.rooms[KITCHEN].furniture.map(({ kind }) => kind)
    expect(COURSES).toEqual(Object.keys(recipes))
    for (const course of COURSES)
      expect(kinds, course).toContain(recipes[course].madeOn)
  })
})

describe("what somebody orders", () => {
  const BY = MORNING * DAY + 8 * HOUR
  const carried = { kind: "carried", by: "ann", since: 1 } as const

  it.each<{ what: Dish; is: readonly string[] }>([
    { what: ["toast", "eggs"], is: ["toast", "eggs"] },
    { what: ["eggs"], is: ["eggs"] },
    // As it was written before there was a list
    { what: "both", is: ["toast", "eggs"] },
    { what: "toast", is: ["toast"] },
  ])("is all of $what, on one tray", ({ what, is }) => {
    expect(coursesOf(what)).toEqual(is)
    expect(priceOf(what, CONFIG)).toBe(
      coursesOf(what).reduce((sum, course) => sum + recipes[course].price, 0),
    )
    const full = Object.fromEntries(is.map((course) => [course, "good"]))
    const order = { what, by: BY }
    expect(isOrderOn(order, { ...carried, ...full })).toBe(true)
    for (const course of is)
      expect(
        isOrderOn(order, { ...carried, ...full, [course]: undefined }),
      ).toBe(false)
    const state = waiting(order, BY - 20)
    expect(stateOf(state, world)).toBe(state)
    const read = readSave(writeSave(state))
    expect(read.ok && eaterIn(read.state).breakfast).toEqual(order)
  })

  it("is only what there is, each once", () => {
    const state = waiting({ what: "eggs", by: BY }, BY - 20)
    for (const what of [[], ["gold"], ["eggs", "eggs"], "gold"]) {
      const breakfast = { what: what as unknown as Dish, by: BY }
      expect(stateOf(withGuest(state, EATER, { breakfast }), world)).toBeNull()
    }
  })
})
