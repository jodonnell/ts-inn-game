import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, isToTurn, trayOf, vesselOf } from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Kitchen } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import { by, inKitchen, KITCHEN, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * Pancakes: they are poured, turned once, and burn on either side. Then their skillet is carried
 * to the trash can, as the pan is with burnt eggs. See cooking.ts.
 */

const { steps } = CONFIG.recipes.pancakes
const [first, second] = steps
const menu = { juice: 1, pancakes: 1 }
const at = (
  players: Parameters<typeof inKitchen>[0],
  kitchen: Partial<Kitchen> = {},
): GameState => ({
  ...inKitchen(players),
  kitchen: { opensOn: 1, menu, ...kitchen },
})
const canDo = (state: GameState, id = "ann") =>
  interactionsOf(world, state, playerOf(state, id), CONFIG)
const press = (state: GameState) => step(step(state, { ann: PRESS }))
/** The same so many minutes later, a step past them. */
const after = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG) + 1,
})
const goTo = (state: GameState, piece: Parameters<typeof by>[0]) => ({
  ...state,
  players: state.players.map((each) => ({ ...each, place: by(piece) })),
})
const how = (state: GameState) => cookedOn(state, "pancakes", CONFIG)

const start = at({ ann: by("griddle") })
const poured = press(start)
const bubbling = after(poured, first.takes)
const turned = press(bubbling)
const done = after(turned, second.takes)

describe("pancakes", () => {
  it("can't be made before they are on the menu", () => {
    const { tap } = canDo(at({ ann: by("griddle") }, { menu: { juice: 1 } }))
    expect(tap).toBeNull()
  })

  it("are poured, and turned once they are done on one side", () => {
    expect(canDo(start).tap).toEqual({ kind: "cook", course: "pancakes" })
    expect(how(poured)).toBe("raw")
    expect(canDo(poured).tap).toBeNull()
    expect(isToTurn(bubbling, "pancakes", CONFIG)).toBe(true)
    expect(canDo(bubbling).tap).toEqual({ kind: "turn", course: "pancakes" })
    expect(isToTurn(turned, "pancakes", CONFIG)).toBe(false)
    expect(how(turned)).toBe("raw")
    expect(how(done)).toBe("good")
    expect(canDo(done).tap).toBeNull()
  })

  it("only go on a tray once both sides are done", () => {
    const tray = { "breakfast-tray-1": { kind: "carried", by: "ann" } } as const
    expect(canDo({ ...bubbling, trays: tray }).tap?.kind).not.toBe("plate")
    const ready = { ...done, trays: tray }
    expect(canDo(ready).tap).toEqual({ kind: "plate", course: "pancakes" })
    const plated = press(ready)
    expect(trayOf(plated, "ann")?.[1]).toMatchObject({ pancakes: "good" })
    expect(plated.kitchen).toEqual({ opensOn: 1, menu })
  })

  it.each([
    ["first", bubbling, first.burnsAfter!],
    ["second", done, second.burnsAfter!],
  ])("burn on the %s side, and go to the trash in their skillet", (...of) => {
    const [, state, minutes] = of
    const burnt = after(state, minutes)
    expect(how(burnt)).toBe("burnt")
    expect(isToTurn(burnt, "pancakes", CONFIG)).toBe(false)
    expect(canDo(burnt).tap).toEqual({ kind: "liftPan", vessel: "skillet" })
    const lifted = press(burnt)
    expect(vesselOf(lifted, "ann")).toMatchObject([
      "skillet",
      { pancakes: "burnt" },
    ])
    expect(how(lifted)).toBeNull()
    const { goals } = whereItGoes(world, lifted, playerOf(lifted), CONFIG)
    expect(goals).toEqual([{ kind: "trash", id: KITCHEN }])
    expect(canDo(lifted).tap).toEqual({ kind: "panFull", vessel: "skillet" })
    // Eggs are made beside that all the same, and the other pan's place is no place for it.
    expect(canDo(goTo(lifted, "cooker")).tap?.kind).not.toMatch(/Pan|panFull/)
    const emptied = press(goTo(lifted, "trash"))
    const back = goTo(emptied, "griddle")
    expect(canDo(back).tap).toEqual({ kind: "returnPan", vessel: "skillet" })
    const there = press(back)
    expect(there.trays).toEqual({})
    expect(canDo(there).tap).toEqual({ kind: "cook", course: "pancakes" })
  })

  it("wait for their skillet while somebody has it, but eggs don't", () => {
    const away: GameState = {
      ...at({ ann: by("griddle"), bob: by("trash") }),
      trays: { skillet: { kind: "carried", by: "bob" } },
    }
    expect(canDo(away).tap).toEqual({ kind: "noPan", vessel: "skillet" })
    expect(canDo(goTo(away, "cooker")).tap).toMatchObject({ kind: "cook" })
  })

  it("are saved on each side, and only on one that there is", () => {
    for (const state of [poured, turned]) {
      const read = readSave(writeSave(state))
      expect(read.ok && read.state.kitchen).toEqual(state.kitchen)
    }
    const { kitchen } = turned
    const stages = [{ pancakes: steps.length }, { eggs: 1 }]
    for (const stage of stages)
      expect(
        stateOf({ ...turned, kitchen: { ...kitchen!, stage } }, world),
      ).toBeNull()
  })
})
