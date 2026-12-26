import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { by, inKitchen, KITCHEN, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * The trash can of the kitchen, for food that nobody is to have: see cooking.ts.
 */

const canDo = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG)
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const inHand = { kind: "carried", by: "ann" } as const
const withFood = { ...inHand, toast: "good", since: 1 } as const

describe("the trash can", () => {
  const TRAY = "breakfast-tray-1"
  const withTray = (tray: GameState["trays"][string]): GameState => ({
    ...inKitchen({ ann: by("trash") }),
    trays: { [TRAY]: tray },
  })

  it("takes the food from a tray in hand, which can be used again", () => {
    const state = withTray(withFood)
    expect(canDo(state).tap).toEqual({ kind: "tipTray" })
    expect(press(state).trays).toEqual({ [TRAY]: inHand })
  })

  it("has nothing to do with one that has none, nor with empty hands", () => {
    for (const tray of [inHand, { ...inHand, used: true } as const])
      expect(canDo(withTray(tray)).tap?.kind).toBe("putDown")
    expect(canDo(inKitchen({ ann: by("trash") })).tap).toBeNull()
  })

  it("stands where nobody could be before it came: in place of a plant", () => {
    const plan = world.rooms[KITCHEN]
    const can = plan.furniture.find(({ kind }) => kind === "trash")!
    const { unitsPerTile } = CONFIG
    expect(can.x - plan.x).toBe(unitsPerTile)
    // It was one tile less deep, with a wall here.
    expect(can.y - plan.y).toBe(5 * unitsPerTile)
    expect(Math.max(can.width, can.height)).toBeLessThanOrEqual(unitsPerTile)
  })
})
