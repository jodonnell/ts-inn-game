import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { CHEF, letGoIdOf } from "@/src/sim/hiring"
import { NO_INPUT } from "@/src/shared/sim/input"
import { wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { EVENING, OPEN } from "./breakfastTime"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/* The chef is hired by the day once there is a kitchen: see hiring.ts. */

const { perDay } = CONFIG.chef

/** Somebody in the shop on an evening, in an inn with a kitchen that opens on a day, or none. */
const shopping = (opensOn: number | null): GameState => ({
  ...emptyInn(EVENING, 12 * HOUR),
  ...(opensOn !== null && { ...OPEN, kitchen: { opensOn } }),
  players: [
    {
      ...{ id: "ann", place: world.rooms["manager-room"].markers["by-bed"] },
      ...{ inBed: EVENING, page: "shop", reads: 0 },
    },
  ],
})
const choicesOf = (state: GameState) =>
  askedOf(world, state, "ann")?.choices ?? []
/** Picks something, and may press again at once. */
const pick = (state: GameState, choice: string): GameState => {
  const next = frozenTick(world, state, { ann: { ...NO_INPUT, choice } })
  expect(stateOf(next, world)).toBe(next)
  return {
    ...next,
    players: next.players.map((each) => ({ ...each, reads: 0 })),
  }
}
/** What the staff costs more on a day than in the same inn without a chef. */
const costs = (state: GameState, day: number) => {
  const { chef: _, ...without } = state
  void _
  return (
    wagesOf(state, day, CONFIG).today -
    wagesOf({ ...without, spent: state.spent }, day, CONFIG).today
  )
}

describe("the chef in the shop", () => {
  it("is on offer once the inn has a kitchen, on the evening it is bought too", () => {
    expect(choicesOf(shopping(null))).not.toContain(CHEF)
    expect(choicesOf(shopping(EVENING + 1))).toContain(CHEF)
    expect(choicesOf(shopping(EVENING))).toContain(CHEF)
  })

  it("isn't in the state before", () => {
    expect(shopping(1)).not.toHaveProperty("chef")
  })

  it("is paid for each day from the next on, until they are let go", () => {
    const hired = pick(shopping(1), CHEF)
    expect([0, 1, 2].map((by) => costs(hired, EVENING + by))).toEqual([
      ...[0, perDay, perDay],
    ])
    expect(choicesOf(hired)).not.toContain(CHEF)
    const letGo = pick(hired, letGoIdOf(CHEF))
    expect(costs(letGo, EVENING + 1)).toBe(0)
    expect(choicesOf(letGo)).toContain(CHEF)
  })

  it("is owed for all days so far", () => {
    const hired = pick(shopping(1), CHEF)
    const due = (state: GameState) =>
      wagesOf({ ...state, payments: [] }, EVENING + 3, CONFIG).due
    expect(due(hired) - due(shopping(1))).toBe(3 * perDay)
  })
})
