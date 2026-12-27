import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { cookedOn } from "@/src/sim/cooking"
import { isFireLow } from "@/src/sim/fire"
import { innWorld } from "@/src/sim/rooms"
import { stayOf } from "@/src/sim/stays"
import { after, atTime, begun, withTown } from "./days"

/* What the inn has of the food and the fuel that somebody brought home. */

const HOURS = { morning: 7 * 60, noon: 12 * 60, evening: 19 * 60 }
const burntDown = (state: WholeState): WholeState => ({
  ...state,
  fire: { fed: 0, work: 0 },
})
const morningWith = (
  more: Readonly<{ food?: number; fuel?: number; water?: number }>,
) => {
  const { town } = begun()
  const evening = withTown(begun(), { stock: { ...town!.stock, ...more } })
  // The next one
  return burntDown(atTime(evening, 24 * 60 + HOURS.morning))
}
const soupIn = (state: WholeState) => cookedOn(state, "soup", CONFIG)
const todayAt = (state: WholeState) => homeHudOf(innWorld, state, "ann")!.today

describe("food from the diner", () => {
  const next = after(morningWith({ food: 2 }), 1)

  it("has the soup ready in the morning, and nobody has cooked it", () => {
    expect(soupIn(after(morningWith({}), 1))).not.toBe("good")
    expect(soupIn(next)).toBe("good")
    expect(next.town!.stock.food).toBe(1)
    expect(todayAt(next)).toEqual(["food"])
    expect(stateOf(next, innWorld)).not.toBeNull()
  })

  it("is one pot a day", () => {
    const { soup: _, ...kitchen } = next.kitchen!
    void _
    const eaten = after({ ...next, kitchen }, 5)
    expect(soupIn(eaten)).toBeNull()
    expect(eaten.town!.stock.food).toBe(1)
  })

  it("waits for a kitchen", () => {
    const without = after({ ...morningWith({ food: 1 }), kitchen: null }, 1)
    expect(without.town!.stock.food).toBe(1)
  })
})

describe("fuel from the pumps", () => {
  it("keeps the stove burning all day, and nobody has to see to it", () => {
    const first = after(morningWith({ fuel: 1 }), 1)
    expect(first.town!.stock.fuel).toBe(0)
    expect(todayAt(first)).toEqual(["fuel"])
    expect(stateOf(first, innWorld)).not.toBeNull()
    for (const minute of [HOURS.noon, HOURS.evening])
      expect(isFireLow(after(atTime(first, minute), 1), CONFIG)).toBe(false)
  })

  it("is missed by nobody: without it the fire is as ever", () => {
    const state = after(morningWith({}), 1)
    expect(isFireLow(state, CONFIG)).toBe(true)
    expect(todayAt(state)).toEqual([])
    expect(state.town!.supplied?.fuel).toBeUndefined()
  })
})

describe("water for the guests", () => {
  const lodgers = ({ guests }: WholeState) =>
    guests.filter(({ room, plan }) => room !== null && plan !== "out")
  const noonOn = (state: WholeState) =>
    after(atTime(after(state, 1), HOURS.noon + 5), 2)

  it("is drunk, one lot a day, and then nobody has a word to say", () => {
    const next = after(morningWith({ water: 2 }), 5)
    expect(next.town!.stock.water).toBe(1)
    const noon = noonOn(morningWith({ water: 1 }))
    expect(noon.town!.stock.water).toBe(0)
    expect(lodgers(noon).length).toBeGreaterThan(0)
    expect(noon.guests.some(({ thirsty }) => thirsty)).toBe(false)
    expect(homeHudOf(innWorld, noon, "ann")!.isDry).toBe(false)
    expect(stateOf(noon, innWorld)).not.toBeNull()
  })

  it("costs a star of whoever is there at noon, if there is none", () => {
    const morning = after(morningWith({ water: 0 }), 1)
    expect(morning.guests.some(({ thirsty }) => thirsty)).toBe(false)
    expect(homeHudOf(innWorld, morning, "ann")!.isDry).toBe(true)
    const noon = noonOn(morningWith({ water: 0 }))
    expect(lodgers(noon).length).toBeGreaterThan(0)
    for (const guest of lodgers(noon)) {
      expect(guest.thirsty).toBe(true)
      expect(stayOf(guest)?.reasons).toContain("thirsty")
    }
    expect(CONFIG.stars.thirsty).toBeLessThan(0)
    expect(stateOf(noon, innWorld)).not.toBeNull()
  })

  it("is there for some days as one begins", () => {
    expect(begun().town!.stock.water).toBeGreaterThan(1)
  })
})

it("isn't taken from a friend's window if it is wrong", () => {
  const state = after(morningWith({ fuel: 1 }), 1)
  const wrong = withTown(state, { supplied: { day: -1 } })
  expect(stateOf(wrong, innWorld)).toBeNull()
})
