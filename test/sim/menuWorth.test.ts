import { expect, it } from "vitest"
import { stepBreakfast } from "@/src/sim/breakfast"
import { MINUTES_PER_DAY as DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { priceOf } from "@/src/sim/recipes"
import type { GameState, Guest, MenuId } from "@/src/sim/state"
import { EVENING, MORNING, evening, inn, eaterIn } from "./breakfastTime"

/*
 * What a kitchen earns with more on its menu, if all that is ordered is brought and good. How
 * much of that gets done is counted by a bot: see scripts/count/kitchen.ts.
 */

/** Many guests, for the average of what they order. */
const MANY = 600
/** Those of a small inn, with one of its five rooms free. */
const FEW = 4

const crowd = (guest: Guest) =>
  Array.from({ length: MANY }, (_, i): Guest => ({ ...guest, id: `g${i}` }))
const costOf = (guests: readonly Guest[]) =>
  guests.reduce(
    (sum, { breakfast }) =>
      sum + (breakfast ? priceOf(breakfast.what, CONFIG) : 0),
    0,
  )

/** What so few guests order in a day, on average, by its price. */
const orderedWith = (menu: readonly MenuId[]) => {
  const kitchen = {
    opensOn: 1,
    menu: Object.fromEntries(menu.map((id) => [id, 1])),
  }
  const ordered = (before: readonly Guest[], after: GameState) =>
    stepBreakfast(before, { ...after, kitchen }, CONFIG)

  const night = evening()
  const sleeper = {
    ...eaterIn(night),
    breakfast: undefined,
    abed: true as const,
  }
  const awake = crowd({ ...sleeper, abed: undefined })
  const at = stepsIn(EVENING * DAY + 22 * 60 - timeOf(night, CONFIG), CONFIG)
  const step = night.step + at
  const breakfast = costOf(
    ordered(awake, { ...night, step, guests: crowd(sleeper) }),
  )

  const { from, to } = CONFIG.supper.orders
  let state = inn(MORNING * DAY + from - 1, { decided: MORNING })
  state = { ...state, guests: crowd(eaterIn(state)) }
  while (timeOf(state, CONFIG) <= MORNING * DAY + to)
    state = {
      ...{ ...state, step: state.step + 1 },
      guests: ordered(state.guests, { ...state, step: state.step + 1 }),
    }
  return ((breakfast + costOf(state.guests)) * FEW) / MANY
}

/** Each meal, after all that has to be there before it. */
it.each([
  ["juice", []],
  ["pancakes", ["juice"]],
  ["fullBreakfast", ["juice", "pancakes"]],
  ["soup", []],
  ["sandwiches", ["soup"]],
] as const)(
  "%s pays for itself in three to five days in a small inn",
  (id, before) => {
    const more = orderedWith([...before, id]) - orderedWith(before)
    const days = CONFIG.menu[id].price / more
    expect(days).toBeGreaterThan(2.7)
    expect(days).toBeLessThan(5.3)
  },
)
