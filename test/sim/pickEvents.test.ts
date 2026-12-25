import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import {
  type Drawn,
  type LaterEvent,
  pickAsked,
  pickEvents,
} from "@/src/sim/pickEvents"
import { DAY, HOUR } from "./saturday"

const { fromDay } = CONFIG.troubles

const anEvent = (id: string, about: Partial<LaterEvent> = {}): LaterEvent => ({
  ...{ id, weight: 1, fromDay, comes: { from: 9 * HOUR, to: 18 * HOUR } },
  start: (_, state) => state,
  ...about,
})
const named = (...ids: string[]) => ids.map((id) => anEvent(id))

/** What each of so many days brings, one after another. */
const daysOf = (
  events: readonly LaterEvent[],
  count = 200,
  seed = 1,
  first = fromDay,
) => {
  let drawn: Drawn = { random: seed, seen: [], due: [] }
  return Array.from({ length: count }, (_, i) => {
    drawn = pickEvents(events, first + i, drawn, CONFIG)
    return drawn.due
  })
}
const idsOn = (day: Drawn["due"]) => day.map(({ id }) => id)

describe("picking what a later day brings", () => {
  it("picks nothing from an empty list, or before the day an event may come", () => {
    expect(daysOf([]).flat()).toEqual([])
    const late = anEvent("late", { fromDay: fromDay + 30 })
    const days = daysOf([late], 60)
    expect(days.slice(0, 30).flat()).toEqual([])
    expect(days.slice(30).flat()).not.toEqual([])
  })

  it("is the same for the same random numbers, and not for others", () => {
    const events = named("a", "b", "c")
    expect(daysOf(events)).toEqual(daysOf(events))
    expect(daysOf(events)).not.toEqual(daysOf(events, 200, 2))
  })

  it("has each come at a time at which it may, on its day", () => {
    const comes = { from: 22 * HOUR, to: 26 * HOUR }
    daysOf([anEvent("night", { comes })]).forEach((due, i) => {
      for (const { at } of due) {
        expect(at - (fromDay + i) * DAY).toBeGreaterThanOrEqual(comes.from)
        expect(at - (fromDay + i) * DAY).toBeLessThan(comes.to)
      }
    })
  })

  it("brings nothing again before all the rest was seen, nor twice in a row", () => {
    const events = named("a", "b", "c", "d", "e")
    const seen = daysOf(events).flatMap(idsOn)
    expect(seen.length).toBeGreaterThan(50)
    // Each round after the first begins with all but the last one of that before.
    const others = events.length - 1
    for (let from = 0; from + others < seen.length; from += others)
      expect(new Set(seen.slice(from, from + others + 1)).size).toBe(
        events.length,
      )
  })

  it("picks the heavier of them sooner", () => {
    const events = [anEvent("light"), anEvent("heavy", { weight: 9 })]
    const firsts = Array.from({ length: 200 }, (_, seed) =>
      daysOf(events, 40, seed * 1000)
        .flatMap(idsOn)
        .at(0),
    )
    const heavy = firsts.filter((id) => id === "heavy").length
    expect(heavy).toBeGreaterThan(160)
    expect(heavy).toBeLessThan(200)
  })

  it("brings more as days go on, and never more than two", () => {
    const events = named(..."abcdefghijklmnopqrstuvwxyz")
    const onDay = (day: number) =>
      Array.from({ length: 400 }, (_, seed) =>
        daysOf(events, 1, seed * 1000, day).flat(),
      )
    const early = onDay(fromDay)
    const late = onDay(fromDay + 20)
    const quiet = (days: typeof early) => days.filter((due) => !due.length)
    const double = (days: typeof early) =>
      days.filter((due) => due.length === 2)
    expect(quiet(early).length).toBeGreaterThan(quiet(late).length)
    expect(quiet(late).length).toBeGreaterThan(0)
    expect(double(early).length).toBeLessThan(double(late).length)
    expect(double(early).length).toBeGreaterThan(0)
    for (const due of [...early, ...late]) {
      expect(due.length).toBeLessThanOrEqual(2)
      expect(new Set(idsOn(due)).size).toBe(due.length)
    }
  })

  it("never has two on a day of which either can't go with the other", () => {
    const events = [
      anEvent("dog", { notWith: ["hen", "goose"] }),
      ...named("hen", "goose"),
    ]
    const pairs = daysOf(events, 400)
      .filter(({ length }) => length === 2)
      .map((due) => idsOn(due).toSorted().join())
    expect([...new Set(pairs)]).toEqual(["goose,hen"])
  })
})

describe("an event that comes only in the course of another", () => {
  const after = { from: 60, to: 180 }
  const power = anEvent("power", { comes: { in: "rain", after } })
  const events = [power, ...named("rain", "mouse")]

  it("comes on some of its days, so long after it", () => {
    const days = daysOf(events)
    const wet = days.filter((due) => idsOn(due).includes("rain"))
    const cut = days.filter((due) => idsOn(due).includes("power"))
    expect(cut.length).toBeGreaterThan(5)
    expect(cut.length).toBeLessThan(wet.length)
    for (const [first, second] of cut) {
      expect(first.id).toBe("rain")
      expect(second.id).toBe("power")
      expect(second.at - first.at).toBeGreaterThanOrEqual(after.from)
      expect(second.at - first.at).toBeLessThan(after.to)
    }
  })

  it("never comes by itself, nor holds up the others", () => {
    expect(daysOf([power]).flat()).toEqual([])
    const all = daysOf(events).flatMap(idsOn)
    expect(all.filter((id) => id === "mouse").length).toBeGreaterThan(20)
  })
})

describe("asking for an event", () => {
  const drawn: Drawn = { random: 1, seen: ["b"], due: [] }

  it("brings just that one, whatever its first day is, and counts it as seen", () => {
    const events = [anEvent("a", { fromDay: 50 }), ...named("b")]
    const { due, seen } = pickAsked(events, "a", 3, drawn)
    expect(idsOn(due)).toEqual(["a"])
    expect(due[0].at).toBeGreaterThanOrEqual(3 * DAY + 9 * HOUR)
    expect(due[0].at).toBeLessThan(3 * DAY + 18 * HOUR)
    expect(seen).toEqual(["b", "a"])
    expect(pickAsked(events, "b", 3, drawn).seen).toEqual(["b"])
  })

  it("brings what it comes in the course of too", () => {
    const comes = { in: "rain", after: { from: 60, to: 180 } }
    const events = [anEvent("power", { comes }), ...named("rain")]
    expect(idsOn(pickAsked(events, "power", 3, drawn).due)).toEqual([
      ...["rain", "power"],
    ])
  })

  it("fails for one that isn't in the list", () => {
    expect(() => pickAsked(named("a"), "nope", 3, drawn)).toThrow("nope")
  })
})
