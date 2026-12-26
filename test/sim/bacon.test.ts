import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, trayOf, vesselOf } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Kitchen } from "@/src/sim/state"
import { by, inKitchen, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * Bacon, for a full breakfast: it goes into the pan beside eggs that are on already, and is
 * quicker than they are. See cooking.ts.
 */

const { bacon, eggs } = CONFIG.recipes
const [strips] = bacon.steps
const [frying] = eggs.steps
const { after } = bacon.goesWith!
const menu = { juice: 1, pancakes: 1, fullBreakfast: 1 }
/** Somebody at the cooker, with eggs on for so many minutes, and what else there is. */
const at = (minutes: number, kitchen: Partial<Kitchen> = {}): GameState => {
  const state = inKitchen({ ann: by("cooker") })
  const eggs = state.step - stepsIn(minutes, CONFIG)
  return { ...state, kitchen: { opensOn: 1, menu, eggs, ...kitchen } }
}
const tapIn = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG).tap
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const later = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG) + 1,
})
const ADD = { kind: "cook", course: "bacon" }

describe("bacon", () => {
  it("goes in beside eggs, once those have been on for a little", () => {
    expect(tapIn(at(after - 1))).toBeNull()
    expect(tapIn(at(after))).toEqual(ADD)
    expect(tapIn(at(frying.takes + 1))).toEqual(ADD)
    expect(tapIn(at(after, { menu: { juice: 1, pancakes: 1 } }))).toBeNull()
    const none = at(after)
    const { eggs: _, ...bare } = none.kitchen!
    void _
    expect(tapIn({ ...none, kitchen: bare })).toEqual({
      ...{ kind: "cook", course: "eggs" },
    })
  })

  it("is done and burns in less time than eggs", () => {
    expect(strips.takes).toBeLessThan(frying.takes)
    expect(strips.burnsAfter!).toBeLessThan(frying.burnsAfter!)
    // Begun as soon as can be, it is still good as the eggs get ready, but not for long.
    const begun = press(at(after))
    const both = later(begun, frying.takes - after)
    for (const course of ["bacon", "eggs"] as const)
      expect(cookedOn(both, course, CONFIG)).toBe("good")
    const burnt = later(begun, strips.takes + strips.burnsAfter!)
    expect(cookedOn(burnt, "bacon", CONFIG)).toBe("burnt")
    expect(cookedOn(burnt, "eggs", CONFIG)).toBe("good")
  })

  it("goes on the tray after the eggs, each with a tap", () => {
    const both = later(press(at(after)), frying.takes - after)
    const tray = { "breakfast-tray-1": { kind: "carried", by: "ann" } } as const
    const one = press({ ...both, trays: tray })
    expect(tapIn(one)).toEqual({ kind: "plate", course: "bacon" })
    const two = press(one)
    expect(trayOf(two, "ann")![1]).toMatchObject({
      eggs: "good",
      bacon: "good",
    })
    expect(two.kitchen).toEqual({ opensOn: 1, menu })
  })

  it("has all in the pan go to the trash if it burns", () => {
    const begun = press(at(after))
    const burnt = later(begun, strips.takes + strips.burnsAfter!)
    expect(tapIn(burnt)).toEqual({ kind: "liftPan" })
    expect(vesselOf(press(burnt), "ann")).toMatchObject([
      "pan",
      { eggs: "burnt", bacon: "burnt" },
    ])
  })
})
