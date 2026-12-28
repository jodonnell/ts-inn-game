import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { forBreakfast, headsOf, portionsOf } from "@/src/game/sim/portions"
import { HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { cookedOn } from "@/src/sim/cooking"
import { innWorld } from "@/src/sim/rooms"
import { stayOf } from "@/src/sim/stays"
import { after, atTime, begun, withTown } from "./days"

/* What the inn has of the food and the water that somebody brought home. */

// By then guests have helped themselves, if nobody has set breakfast out.
const HOURS = { morning: HELP_THEMSELVES + 1, noon: 12 * 60 }
const morningWith = (more: Readonly<{ food?: number; water?: number }>) => {
  const { town } = begun()
  const evening = withTown(begun(), { stock: { ...town!.stock, ...more } })
  // The next one
  return atTime(evening, 24 * 60 + HOURS.morning)
}

/** Who lives here, and is in. */
const lodgers = ({ guests }: WholeState) =>
  guests.filter(({ room, plan }) => room !== null && plan !== "out")
const noonOn = (state: WholeState) =>
  after(atTime(after(state, 1), HOURS.noon + 5), 2)

/* Both go by the same rules. */
describe.each([
  { what: "food", other: "water", minds: "hungry", says: "hasNoFood" },
  { what: "water", other: "food", minds: "thirsty", says: "isDry" },
] as const)("$what for the guests", ({ what, other, minds, says }) => {
  const having = (many: number) => morningWith({ [other]: 5, [what]: many })
  const hudOf = (state: WholeState) => homeHudOf(innWorld, state, "ann")!

  it("is used up, a portion a day for each, and then nobody has a word to say", () => {
    const start = having(2)
    const next = after(start, 5)
    const heads = headsOf(start).length
    // Dinner takes the rest of the food.
    const takes = what === "food" ? forBreakfast(heads, true).proper : heads
    expect(portionsOf(next.town!, what)).toBe(
      portionsOf(start.town!, what) - takes,
    )
    const noon = noonOn(having(1))
    expect(noon.town!.stock[what]).toBe(0)
    expect(lodgers(noon).length).toBeGreaterThan(0)
    expect(noon.guests.some((guest) => guest[minds])).toBe(false)
    expect(hudOf(noon)[says]).toBe(false)
    expect(stateOf(noon, innWorld)).not.toBeNull()
  })

  it("costs a star of whoever is there at noon, if there is none", () => {
    const morning = after(having(0), 1)
    expect(morning.guests.some((guest) => guest[minds])).toBe(false)
    expect(hudOf(morning)[says]).toBe(true)
    const noon = noonOn(having(0))
    expect(lodgers(noon).length).toBeGreaterThan(0)
    for (const guest of lodgers(noon)) {
      expect(guest[minds]).toBe(true)
      expect(stayOf(guest)?.reasons).toContain(minds)
    }
    expect(CONFIG.stars[minds]).toBeLessThan(0)
    expect(stateOf(noon, innWorld)).not.toBeNull()
  })

  it("is there for some days as one begins", () => {
    expect(begun().town!.stock[what]).toBeGreaterThan(1)
  })
})

describe("food from the diner", () => {
  it("is no soup: somebody has to cook that", () => {
    const soupIn = (state: WholeState) => cookedOn(state, "soup", CONFIG)
    expect(soupIn(after(morningWith({ food: 2 }), 1))).toBe(
      soupIn(after(morningWith({ food: 0 }), 1)),
    )
  })

  it("is eaten without a kitchen too", () => {
    const without = after({ ...morningWith({ food: 1 }), kitchen: null }, 1)
    expect(without.town!.stock.food).toBe(0)
  })
})

it("isn't taken from a friend's window if it is wrong", () => {
  const state = after(morningWith({ food: 1 }), 1)
  const wrong = withTown(state, { supplied: { day: -1 } })
  expect(stateOf(wrong, innWorld)).toBeNull()
})
