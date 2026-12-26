import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, isHot } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { PlayerInput } from "@/src/shared/sim/input"
import type { GameState, Tray } from "@/src/sim/state"
import { by, inKitchen, step } from "./breakfastTime"
import { HOLD, playerOf, PRESS } from "./states"

/*
 * Juice, which is pressed by hand: see pressing.ts.
 */

const { workSteps } = CONFIG.recipes.juice.begins as { workSteps: number }
const start: GameState = {
  ...inKitchen({ ann: by("juicer"), bob: by("juicer") }),
  kitchen: { opensOn: 1, menu: { juice: 1 } },
}
const canDo = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG)
const pressed = (ids: readonly string[]) => {
  let [state, steps] = [start, 0]
  const all = (input: PlayerInput) =>
    Object.fromEntries(ids.map((id) => [id, input]))
  while (state.kitchen!.juice === undefined) {
    state = step(state, all(steps === 0 ? PRESS : HOLD))
    steps += 1
    expect(steps).toBeLessThan(10 * workSteps)
  }
  return { state, steps }
}
const withTray = (state: GameState): GameState => ({
  ...state,
  trays: { "breakfast-tray-1": { kind: "carried", by: "ann" } },
})

describe("juice", () => {
  it("isn't there to be pressed before it is on the menu", () => {
    const bare = { ...start, kitchen: { opensOn: 1 } }
    expect(canDo(bare)).toEqual({ tap: null, hold: null })
    expect(step(bare, { ann: HOLD }).kitchen).toEqual(bare.kitchen)
  })

  it("is held down for, and quicker by two", () => {
    expect(canDo(start).hold).toMatchObject({ type: "juice" })
    const alone = pressed(["ann"])
    expect(alone.steps).toBeGreaterThanOrEqual(workSteps)
    expect(pressed(["ann", "bob"]).steps).toBeLessThan(alone.steps)
    expect(alone.state.kitchen?.pressed).toBeUndefined()
  })

  it("is one glass, which waits to be put on a tray", () => {
    const { state } = pressed(["ann"])
    expect(cookedOn(state, "juice", CONFIG)).toBe("good")
    expect(canDo(state)).toEqual({ tap: null, hold: null })
    const later = { ...withTray(state), step: state.step + 100_000 }
    expect(cookedOn(later, "juice", CONFIG)).toBe("good")
    expect(canDo(later).tap).toEqual({ kind: "plate", course: "juice" })
    const on = step(later, { ann: PRESS })
    expect(on.trays["breakfast-tray-1"].juice).toBe("good")
    expect(on.kitchen?.juice).toBeUndefined()
    expect(canDo(on).hold).toBeNull()
  })

  it("doesn't make what is hot beside it any colder", () => {
    const juice: Tray = {
      ...{ kind: "carried", by: "ann", juice: "good", since: 10 },
    }
    expect(isHot(juice, 11, CONFIG)).toBe(false)
    const cold = stepsIn(CONFIG.breakfast.coldAfter, CONFIG)
    const toasted: GameState = {
      ...inKitchen({ ann: by("toaster") }),
      trays: { "breakfast-tray-1": { ...juice, since: 10 } },
    }
    const ready = {
      ...toasted,
      kitchen: { opensOn: 1, menu: { juice: 1 }, toast: 1 },
    }
    expect(ready.step).toBeGreaterThan(10 + cold)
    const on = step(ready, { ann: PRESS })
    expect(isHot(on.trays["breakfast-tray-1"], on.step, CONFIG)).toBe(true)
  })

  it("is in a state as it can be", () => {
    const { kitchen } = start
    expect(
      stateOf({ ...start, kitchen: { ...kitchen!, pressed: 1 } }, world),
    ).not.toBeNull()
    for (const change of [{ pressed: workSteps }, { juice: 1, menu: {} }])
      expect(
        stateOf({ ...start, kitchen: { ...kitchen!, ...change } }, world),
      ).toBeNull()
  })
})
