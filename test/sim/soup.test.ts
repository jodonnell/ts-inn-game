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
 * A pot of soup, which has to be stirred now and then, and is enough for several. See
 * cooking.ts.
 */

const { steps, portions } = CONFIG.recipes.soup
const menu = { soup: 1 }
const at = (kitchen: Partial<Kitchen> = {}, place = by("pot")): GameState => ({
  ...inKitchen({ ann: place }),
  kitchen: { opensOn: 1, menu, ...kitchen },
})
const tapIn = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG).tap
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const later = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG) + 1,
})
const STIR = { kind: "turn", course: "soup" }
const TRAY = { kind: "carried", by: "ann" } as const

/** One that has had all of its stirring, and is ready. */
const done = steps
  .slice(0, -1)
  .reduce((state, { takes }) => press(later(state, takes)), press(at()))
const ready = later(done, steps.at(-1)!.takes)

describe("soup", () => {
  it("is put on at the pot, once that is bought", () => {
    expect(tapIn(at({ menu: undefined }))).toBeNull()
    expect(tapIn(at())).toEqual({ kind: "cook", course: "soup" })
  })

  it("wants to be stirred more than once until it is done", () => {
    expect(steps.length).toBeGreaterThan(2)
    let state = press(at())
    for (const { takes } of steps.slice(0, -1)) {
      expect(tapIn(state)).toBeNull()
      state = later(state, takes)
      expect(tapIn(state)).toEqual(STIR)
      state = press(state)
    }
    expect(cookedOn(state, "soup", CONFIG)).toBe("raw")
    expect(cookedOn(ready, "soup", CONFIG)).toBe("good")
  })

  it("catches if nobody does, and goes to the trash in its pot", () => {
    const [{ takes, burnsAfter }] = steps
    const burnt = later(press(at()), takes + burnsAfter!)
    expect(tapIn(burnt)).toEqual({ kind: "liftPan", vessel: "pot" })
    const lifted = press(burnt)
    expect(vesselOf(lifted, "ann")).toMatchObject(["pot", { soup: "burnt" }])
    expect(lifted.kitchen).toEqual({ opensOn: 1, menu })
  })

  it("keeps once it is done, for as many bowls as it is", () => {
    let state = later(ready, 600)
    expect(portions).toBeGreaterThan(2)
    for (let i = 0; i < portions!; i += 1) {
      expect(cookedOn(state, "soup", CONFIG)).toBe("good")
      const served = press({ ...state, trays: { "breakfast-tray-1": TRAY } })
      expect(trayOf(served, "ann")![1].soup).toBe("good")
      // One is enough for a tray.
      expect(tapIn(served)?.kind).not.toBe("plate")
      state = { ...served, trays: {} }
    }
    expect(state.kitchen).toEqual({ opensOn: 1, menu })
    expect(tapIn(state)).toEqual({ kind: "cook", course: "soup" })
  })
})
