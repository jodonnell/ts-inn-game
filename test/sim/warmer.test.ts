import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import {
  isHot,
  trayOf,
  trayIdsOf,
  traysLeft,
  type KitchenPiece,
} from "@/src/sim/cooking"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Kitchen, Tray } from "@/src/sim/state"
import { tapMarkOf } from "@/src/ui/hud/taps"
import { by, inKitchen, step } from "./breakfastTime"
import { playerOf, PRESS } from "./states"

/*
 * What is bought for the kitchen besides meals: two more trays, and a lamp that keeps what is
 * under it as hot as it was. See cooking.ts.
 */

const menu = { trays: 1, warmer: 1 }
const HELD = { kind: "carried", by: "ann" } as const
const at = (
  piece: KitchenPiece,
  trays: Readonly<Record<string, Tray>> = {},
  kitchen: Partial<Kitchen> = {},
): GameState => ({
  ...inKitchen({ ann: by(piece) }),
  ...{ kitchen: { opensOn: 1, menu, ...kitchen }, trays },
})
const tapIn = (state: GameState) =>
  interactionsOf(world, state, playerOf(state), CONFIG).tap
const press = (state: GameState) => step(step(state, { ann: PRESS }))
const later = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG),
})
const [one, two, three] = trayIdsOf(CONFIG)
const { coldAfter } = CONFIG.breakfast
const eggs = (state: GameState): Tray => ({
  ...{ ...HELD, eggs: "good" },
  since: state.step - stepsIn(coldAfter / 2, CONFIG),
})

describe("two more trays", () => {
  it("are on the shelf once they are bought", () => {
    const bare = at("trays", {}, { menu: {} })
    expect(traysLeft(bare, CONFIG)).toBe(CONFIG.breakfast.trays)
    const more = at("trays")
    expect(traysLeft(more, CONFIG)).toBe(CONFIG.breakfast.trays + 2)
    // All can be taken, and each is another.
    let state = more
    for (let i = 0; i < CONFIG.breakfast.trays + 2; i += 1) {
      state = press(state)
      const [id] = trayOf(state, "ann")!
      const eaten = {
        ...state.kitchen!.eaten,
        [id]: { room: "room-2", until: Math.floor(timeOf(state, CONFIG)) + 10 },
      }
      state = { ...state, trays: {}, kitchen: { ...state.kitchen!, eaten } }
    }
    expect(traysLeft(state, CONFIG)).toBe(0)
  })
})

describe("the warming lamp", () => {
  const start = at("warmer")
  const state = { ...start, trays: { [one]: eggs(start) } }
  const under = press(state)

  it("has a tray stand under it, and keeps it as hot as it was", () => {
    expect(tapIn(state)).toEqual({ kind: "keepWarm" })
    expect(trayOf(under, "ann")).toBeUndefined()
    const long = step(later(under, 5 * coldAfter))
    expect(isHot(long.trays[one], long.step, CONFIG)).toBe(true)
    // It goes on getting cold from there once it is taken again.
    const taken = press(long)
    const [, tray] = trayOf(taken, "ann")!
    expect(tray.eggs).toBe("good")
    expect(isHot(tray, taken.step, CONFIG)).toBe(true)
    const cold = later(taken, coldAfter / 2 + 1)
    expect(isHot(tray, cold.step, CONFIG)).toBe(false)
  })

  it("has its mark up there, for who could take the tray from it", () => {
    const tap = tapIn(under)!
    expect(tap).toEqual({ kind: "pickUp", id: one })
    const mark = tapMarkOf(world, under, playerOf(under), tap, CONFIG)
    expect(mark?.kind).toBe("warmer")
  })

  it("keeps nothing warm that isn't, and has nothing to do with an empty tray", () => {
    const cold = { ...eggs(start), since: 1 }
    const kept = press({ ...start, trays: { [one]: cold } })
    expect(isHot(kept.trays[one], kept.step, CONFIG)).toBe(false)
    const empty = { ...start, trays: { [one]: HELD } }
    expect(tapIn(empty)).not.toMatchObject({ kind: "keepWarm" })
  })

  it("has room for two, each beside the other", () => {
    const both = press({
      ...under,
      trays: { ...under.trays, [two]: eggs(under) },
    })
    const places = [one, two].map((id) => {
      const { x, y } = both.trays[id] as Readonly<{ x: number; y: number }>
      return `${x},${y}`
    })
    expect(new Set(places).size).toBe(2)
    const full = { ...both, trays: { ...both.trays, [three]: eggs(both) } }
    expect(tapIn(full)).toEqual({ kind: "lampFull" })
    expect(trayOf(press(full), "ann")![0]).toBe(three)
  })

  it("is only there once it is bought", () => {
    const { kitchen } = at("warmer", {}, { menu: { trays: 1 } })
    expect(tapIn({ ...state, kitchen })?.kind).toBe("putDown")
    // Nothing is kept warm by itself.
    const lit = under.trays[one]
    const gone = { ...under, kitchen: { ...kitchen! } }
    expect(lit).toHaveProperty("warm")
    expect(stateOf(gone, world)).toBeNull()
  })
})
