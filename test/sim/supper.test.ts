import { describe, expect, it } from "vitest"
import { stepBreakfast } from "@/src/sim/breakfast"
import { MINUTES_PER_DAY as DAY, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { coursesOf } from "@/src/sim/recipes"
import type { GameState, Guest, Kitchen } from "@/src/sim/state"
import { HUNGRY, MORNING, eaterIn, inn, step } from "./breakfastTime"

/*
 * Supper, which guests order in the afternoon once there is any on the menu: see breakfast.ts.
 */

const { orders, until, last } = CONFIG.supper
const SURE = {
  ...HUNGRY,
  menu: { ...CONFIG.menu, soup: { ...CONFIG.menu.soup, supper: 100 } },
}
const SOUP: Kitchen = { opensOn: 1, menu: { soup: MORNING } }

/** Two guests up in their rooms, from just before the first could order until none does any more. */
const afternoon = (
  kitchen: Kitchen = SOUP,
  change: Partial<Guest> = {},
  config = SURE,
): readonly GameState[] => {
  const from = MORNING * DAY + orders.from - 1
  const start = { ...inn(from, { decided: MORNING, ...change }), kitchen }
  const states: GameState[] = [start]
  while (timeOf(states.at(-1)!, config) < MORNING * DAY + orders.to)
    states.push(step(states.at(-1)!, {}, config))
  return states
}
const orderIn = (states: readonly GameState[]) =>
  states.map(eaterIn).find(({ breakfast }) => breakfast)?.breakfast

const played = afternoon()

describe("supper", () => {
  it("is ordered in the afternoon, for later on the same day", () => {
    const i = played.findIndex((state) => eaterIn(state).breakfast)
    const [now, { what, by }] = [timeOf(played[i], SURE), orderIn(played)!]
    expect(coursesOf(what)).toEqual(["soup"])
    expect(by - now).toBeGreaterThanOrEqual(until.from)
    expect(by).toBeLessThanOrEqual(MORNING * DAY + last)
    expect(by % CONFIG.breakfast.every).toBe(0)
  })

  it("isn't ordered by everybody at once", () => {
    const at = (id: string) =>
      played.findIndex(
        ({ guests }) => guests.find((each) => each.id === id)?.breakfast,
      )
    const others = played[0].guests.map(({ id }) => id)
    expect(others.length).toBeGreaterThan(1)
    expect(new Set(others.map(at)).size).toBe(others.length)
    expect(others.map(at)).not.toContain(-1)
  })

  it("needs something for it on the menu", () => {
    expect(orderIn(afternoon({ opensOn: 1 }))).toBeUndefined()
    const tomorrow = { opensOn: 1, menu: { soup: MORNING + 1 } }
    expect(orderIn(afternoon(tomorrow))).toBeUndefined()
  })

  it("is never on one tray with what is had for breakfast", () => {
    const soups = CONFIG.dishes.filter(({ what }) => what.includes("soup"))
    expect(soups).not.toEqual([])
    for (const { what } of soups)
      for (const course of what)
        expect(CONFIG.recipes[course].meal).toBe("supper")
  })

  it("isn't ordered by who is about to go out, or is asleep", () => {
    const out = { at: MORNING * DAY + orders.from + 30, lasts: 120 }
    expect(orderIn(afternoon(SOUP, { outing: out }))).toBeUndefined()
    // The step in which they order as they are up
    const i = played.findIndex((state) => eaterIn(state).breakfast)
    const now = played[i]
    const orderOf = (change: Partial<Guest>) => {
      const guest = { ...eaterIn(played[i - 1]), ...change }
      return stepBreakfast([guest], { ...now, guests: [guest] }, SURE)[0]
        .breakfast
    }
    expect(orderOf({})).toBeDefined()
    expect(orderOf({ abed: true })).toBeUndefined()
  })
})
