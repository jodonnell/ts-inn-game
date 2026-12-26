import { expect, it, vi } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { isAsleep } from "@/src/sim/beds"
import { laterDay } from "@/src/sim/laterDay"
import type { LaterEvent } from "@/src/sim/pickEvents"
import { innWorld as world } from "@/src/sim/rooms"
import { comingTomorrow } from "@/src/sim/troubles"
import { DAY, HOUR, minutesOf } from "./saturday"

/** Events that are made up, for what a game needs that is to begin shortly before them. */
const madeUp = vi.hoisted(() => {
  const event = (id: string, from: number): LaterEvent => ({
    ...{ id, weight: 1, fromDay: 3, comes: { from, to: from + 1 } },
    start: (_, state) => state,
  })
  return [
    event("early", 4.5 * 60),
    {
      ...event("atNight", 4 * 60 + 1),
      tryOut: { before: -60 },
      start: (_, state) => ({ ...state, guests: [] }),
    },
    { ...event("evening", 8 * 60), tryOut: { before: 12 * 60 } },
    {
      ...event("prepared", 12 * 60),
      tryOut: { prepare: (_, state) => ({ ...state, guests: [] }) },
    },
    {
      ...event("kept", 12 * 60),
      tryOut: { keep: (state) => ({ ...state, mud: [], pileUp: 5 }) },
    },
  ] satisfies LaterEvent[]
})
vi.mock("@/src/sim/laterEvents", () => ({ LATER_EVENTS: madeUp }))

const begun = (event: string) =>
  laterDay(world, { seed: 1, players: ["ann"], event })
const DUE = 3 * DAY

it("begins in the night before an event that comes early, with all asleep", () => {
  const state = begun("early")
  expect(minutesOf(state)).toBeLessThan(DUE + 4.5 * HOUR)
  expect(minutesOf(state)).toBeGreaterThan(DUE + 3.5 * HOUR)
  expect(state.guests.length).toBeGreaterThan(1)
  expect(state.guests.every(isAsleep)).toBe(true)
  expect(stateOf(state, world)).toBe(state)
})

it("begins as long before an event as that needs, also the evening before", () => {
  const state = begun("evening")
  const before = DUE + 8 * HOUR - minutesOf(state)
  expect(before).toBeLessThanOrEqual(12 * HOUR)
  expect(before).toBeGreaterThan(11.9 * HOUR)
  expect(state.troubles.due.map(({ id }) => id)).toEqual(["evening"])
  // Whoever tells of the next day tells of what is to be tried out.
  expect(comingTomorrow(world, state, CONFIG)).toEqual(state.troubles.due)
  expect(stateOf(state, world)).toBe(state)
})

it("has all prepared that an event needs", () => {
  expect(begun("prepared").guests).toEqual([])
  expect(CONFIG.troubles.fromDay).toBeLessThan(3)
  expect(begun("kept").pileUp).toBe(5)
})

it("begins after an event that comes while all sleep, if that says so", () => {
  const state = begun("atNight")
  expect(minutesOf(state)).toBeGreaterThanOrEqual(DUE + 5 * HOUR)
  expect(minutesOf(state)).toBeLessThan(DUE + 5.1 * HOUR)
  // It has begun by then.
  expect(state.guests).toEqual([])
})
