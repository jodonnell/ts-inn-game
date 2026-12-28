import { describe, expect, it } from "vitest"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { daysLeft, TANK } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { isFireLow } from "@/src/sim/fire"
import { generatorIn, isOutOfFuel, isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { middleOf, type Place } from "@/src/sim/world"
import { after, atTime, begun, pressing, withAt, withTown } from "./days"

/* The generator in the lean-to, which all the light of the inn comes from. */

const { room, area } = generatorIn(innWorld)!
const BESIDE: Place = {
  x: Math.round(middleOf(area).x),
  y: area.y + area.height + CONFIG.playerHalfSize + 1,
}
/** On the next day */
const NOON = (24 + 12) * 60
/** At noon, with so much in the tank and so many cans. */
const inn = (tank: number, fuel = 0): WholeState => {
  const state = begun()
  const stock = { ...state.town!.stock, fuel }
  return withAt(atTime(withTown(state, { tank, stock }), NOON), BESIDE)
}
const withSmall = (state: WholeState, littleFuel: number) =>
  withTown(state, { stock: { ...state.town!.stock, littleFuel } })
const actAt = (state: WholeState) =>
  actOf(innWorld, state, state.players[0], CONFIG)
const hud = (state: WholeState) => homeHudOf(innWorld, state, "ann")!
const burnt = (state: WholeState) =>
  state.town!.tank - after(state, 10).town!.tank

describe("the generator", () => {
  it("stands in the lean-to, with enough in it for two days as a game begins", () => {
    expect(room).toBe("lean-to")
    const state = begun()
    expect(daysLeft(state)).toBeGreaterThanOrEqual(2)
    expect(daysLeft(state)).toBeLessThan(3)
    expect(state.town!.stock.fuel).toBe(0)
  })

  it("burns faster the more guests there are", () => {
    const state = inn(TANK.holds)
    const empty = { ...state, guests: [] }
    expect(burnt(empty)).toBeGreaterThan(0)
    expect(burnt(state)).toBeGreaterThan(burnt(empty))
    expect(daysLeft(state)).toBeLessThan(daysLeft(empty))
  })

  it("burns next to nothing at night, or while the power is out", () => {
    const night = atTime(inn(TANK.holds), 22 * 60)
    expect(burnt(night)).toBe(0)
    const { step } = inn(TANK.holds)
    const cut = {
      ...inn(TANK.holds),
      power: { out: step, work: 0, noFuel: true as const },
    }
    expect(burnt(cut)).toBe(0)
  })

  it("lasts as long as it says", () => {
    const state = inn(TANK.can)
    const perStep = burnt(state) / 10
    const day = TANK.can / daysLeft(state)
    // From when people get up until one can go out
    const { stepsPerDay } = CONFIG
    expect(day / perStep).toBeGreaterThan(stepsPerDay / 2)
    expect(day / perStep).toBeLessThan(stepsPerDay)
  })
})

describe("an empty tank", () => {
  const dry = after(inn(1), 2)

  it("puts all the lights out, for as long as nobody fills it", () => {
    expect(isPowerOut(inn(1))).toBe(false)
    expect(dry.town!.tank).toBe(0)
    expect(isOutOfFuel(dry)).toBe(true)
    expect(isOutOfFuel(after(dry, 200))).toBe(true)
    expect(stateOf(dry, innWorld)).not.toBeNull()
  })

  it("is told of, and so is how long it lasts before that", () => {
    expect(hud(dry).fuel).toEqual({ isOut: true, days: 0 })
    const { days, isOut } = hud(inn(TANK.can)).fuel
    expect(isOut).toBe(false)
    expect(days).toBe(Math.floor(daysLeft(inn(TANK.can))))
  })

  it("is filled with a can, and the lights are back", () => {
    const { town } = dry
    const ready = withTown(dry, { stock: { ...town!.stock, fuel: 2 } })
    expect(actAt(ready)).toEqual({ kind: "refuel", lacks: null })
    const lit = after(ready, 1, { ann: pressing })
    expect(lit.town!.stock.fuel).toBe(1)
    expect(lit.town!.tank).toBeGreaterThan(0.99 * TANK.can)
    expect(isPowerOut(lit)).toBe(false)
    expect(isPowerOut(after(lit, 20))).toBe(false)
  })
})

describe("filling it", () => {
  it("takes a can, and does nothing without one", () => {
    const state = inn(TANK.can / 2)
    expect(actAt(state)).toEqual({ kind: "refuel", lacks: "fuel" })
    const pressed = after(state, 1, { ann: pressing })
    expect(pressed.town!.tank).toBeLessThan(state.town!.tank)
    expect(pressed.town!.stock.fuel).toBe(0)
  })

  it("wastes nothing: a can has to fit", () => {
    const state = inn(TANK.holds - TANK.can + 1, 1)
    expect(actAt(state)).toEqual({ kind: "refuel", lacks: "room" })
    expect(after(state, 1, { ann: pressing }).town!.stock.fuel).toBe(1)
  })

  it("takes a small can as well, which holds a third of a large one", () => {
    const state = withSmall(inn(0.1 * TANK.can), 1)
    expect(actAt(state)).toEqual({ kind: "refuel", lacks: null })
    const poured = after(state, 1, { ann: pressing })
    expect(poured.town!.stock.littleFuel).toBe(0)
    expect(poured.town!.tank).toBeCloseTo((0.1 + 1 / 3) * TANK.can, -3)
    expect(TANK.small * 3).toBe(TANK.can)
  })

  it("takes the largest can that fits", () => {
    const pour = (tank: number) => {
      const { stock } = after(withSmall(inn(tank, 1), 1), 1, {
        ann: pressing,
      }).town!
      return [stock.fuel, stock.littleFuel]
    }
    expect(pour(0.5 * TANK.can)).toEqual([0, 1])
    expect(pour(TANK.holds - TANK.small)).toEqual([1, 0])
    expect(pour(TANK.holds - TANK.small / 2)).toEqual([1, 1])
  })

  it("takes a can out of the backpack of who pours it, before one off the shelf", () => {
    const pour = (state: WholeState, pack: readonly LootId[]) => {
      const packs = { ann: packOf(pack), bob: packOf(["fuel"]) }
      const at = withTown(state, { packs })
      expect(actAt(at)).toEqual({ kind: "refuel", lacks: null })
      const { town } = after(at, 1, { ann: pressing })
      const { fuel, littleFuel } = town!.stock
      expect(town!.packs.bob).toEqual(packs.bob)
      return [whatIn(town!.packs.ann ?? []), fuel, littleFuel]
    }
    const low = inn(0.5 * TANK.can)
    expect(pour(low, ["fuel", "wood"])).toEqual([["wood"], 0, 0])
    expect(pour(inn(1, 1), ["fuel"])).toEqual([[], 1, 0])
    // Also a small one before a large one there, but only if it fits
    expect(pour(inn(1, 1), ["littleFuel"])).toEqual([[], 1, 0])
    expect(pour(inn(1), ["littleFuel", "fuel"])).toEqual([["littleFuel"], 0, 0])
    const full = inn(TANK.holds - TANK.small)
    expect(pour(withSmall(full, 1), ["fuel"])).toEqual([["fuel"], 0, 0])
  })

  it("doesn't take one that somebody else carries", () => {
    const other = withTown(inn(1), { packs: { bob: packOf(["fuel"]) } })
    expect(actAt(other)).toEqual({ kind: "refuel", lacks: "fuel" })
  })

  it("is only done beside it", () => {
    const door = innWorld.rooms[room].markers.entrance
    expect(actAt(withAt(inn(1, 1), door))?.kind).not.toBe("refuel")
  })
})

it("has all the fuel there is: the stove in the lobby is fed by hand", () => {
  const state = { ...inn(TANK.can, 3), fire: { fed: 0, work: 0 } }
  const later = after(state, 5)
  expect(later.town!.stock.fuel).toBe(3)
  expect(isFireLow(later, CONFIG)).toBe(true)
})

it("isn't taken from a friend's window with more in it than it holds", () => {
  for (const tank of [-1, 0.5, TANK.holds + 1])
    expect(stateOf(withTown(begun(), { tank }), innWorld)).toBeNull()
})
