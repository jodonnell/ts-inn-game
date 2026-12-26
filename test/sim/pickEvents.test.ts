import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import {
  type Drawn,
  firstDayOf,
  needsRainOn,
  type LaterEvent,
  pickAsked,
  pickEvents,
  possibleOn,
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

  it("leaves the place of the second to what else a day has, and draws the first as ever", () => {
    const events = named("a", "b", "c", "d")
    const drawn: Drawn = { random: 5, seen: [], due: [] }
    const usual = pickEvents(events, fromDay + 1, drawn, CONFIG)
    expect(usual.due).toHaveLength(2)
    const story = { id: "story", at: (fromDay + 1) * DAY + 10 * HOUR }
    const besides: string[][] = []
    const day = pickEvents(events, fromDay + 1, drawn, CONFIG, (ids) => {
      besides.push([...ids])
      return story
    })
    expect(day.due).toEqual([usual.due[0], story])
    expect(day.seen).toEqual([usual.due[0].id])
    expect(besides).toEqual([[usual.due[0].id]])
    const without = pickEvents(
      ...([events, fromDay + 1, drawn, CONFIG, () => undefined] as const),
    )
    expect(without).toEqual(usual)
  })

  it("has what else there is also on a day that brings nothing", () => {
    const story = { id: "story", at: (fromDay + 1) * DAY + 10 * HOUR }
    const drawn: Drawn = { random: 5, seen: [], due: [] }
    const { due } = pickEvents(
      ...([[], fromDay + 1, drawn, CONFIG, () => story] as const),
    )
    expect(due).toEqual([story])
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

  it("brings two every day, from the first on, and never more", () => {
    for (const due of daysOf(named(..."abcdefghijklmnopqrstuvwxyz"), 13)) {
      expect(due.length).toBe(2)
      expect(new Set(idsOn(due)).size).toBe(2)
    }
  })

  it("brings one if no other fits", () => {
    const events = [anEvent("dog", { notWith: ["hen"] }), anEvent("hen")]
    for (const due of daysOf(events, 20)) expect(due.length).toBe(1)
  })

  it("can bring less, by the numbers of the inn", () => {
    const events = named(..."abcdefghijklmnopqrstuvwxyz")
    const counts = (troubles: Partial<typeof CONFIG.troubles>) => {
      const config = {
        ...CONFIG,
        troubles: { ...CONFIG.troubles, ...troubles },
      }
      const days = Array.from({ length: 400 }, (_, seed) =>
        pickEvents(
          events,
          fromDay,
          { random: seed * 1000, seen: [], due: [] },
          config,
        ),
      )
      return [0, 1, 2].map(
        (count) => days.filter(({ due }) => due.length === count).length,
      )
    }
    expect(counts({ some: 0 })).toEqual([400, 0, 0])
    expect(counts({ two: 0 })).toEqual([0, 400, 0])
    for (const count of counts({ some: 60, two: 50 }))
      expect(count).toBeGreaterThan(50)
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

describe("the first day on which something may come", () => {
  const { fromTime } = CONFIG.troubles
  const dayAt = (minutes: number) => fromDay * DAY + minutes
  const timesOf = (event: LaterEvent, day = fromDay) =>
    Array.from({ length: 200 }, (_, seed) =>
      daysOf([event], 1, seed * 1000, day).flat(),
    ).flatMap((due) => due.map(({ at }) => at))
  const morning = { from: fromTime - 4 * HOUR, to: fromTime }

  it("has it come from its hour on, also what may come sooner on others", () => {
    const comes = { from: fromTime - 3 * HOUR, to: fromTime + 3 * HOUR }
    const event = anEvent("day", { comes })
    const times = timesOf(event)
    expect(times.length).toBeGreaterThan(50)
    expect(Math.min(...times)).toBeGreaterThanOrEqual(dayAt(fromTime))
    expect(Math.max(...times)).toBeLessThan(dayAt(comes.to))
    const next = timesOf(event, fromDay + 1)
    expect(Math.min(...next)).toBeLessThan(dayAt(DAY + fromTime))
  })

  it("has nothing that comes only before that hour, which waits a day", () => {
    const event = anEvent("morning", { comes: morning })
    expect(timesOf(event)).toEqual([])
    expect(timesOf(event, fromDay + 1).length).toBeGreaterThan(50)
    expect(firstDayOf([event], "morning", CONFIG)).toBe(fromDay + 1)
  })

  it("holds for what is asked for, unless that never comes so late", () => {
    const drawn: Drawn = { random: 1, seen: [], due: [] }
    const comes = { from: 0, to: fromTime + 1 }
    const events = [
      anEvent("day", { comes }),
      anEvent("morning", { comes: morning }),
    ]
    const askedAt = (id: string) =>
      pickAsked(events, id, fromDay, drawn, CONFIG).due[0].at
    expect(askedAt("day")).toBe(dayAt(fromTime))
    expect(askedAt("morning")).toBeLessThan(dayAt(fromTime))
  })
})

describe("an event for days without planned weather", () => {
  const planned = [fromDay + 1, fromDay + 4]
  const spell = (day: number) => {
    const [first] = CONFIG.weather
    const from = day * DAY + 12 * HOUR
    return { ...first, from, full: from, clearsFrom: from, over: from }
  }
  const rainy = { ...CONFIG, weather: planned.map(spell) }
  const onDay = (day: number, events: readonly LaterEvent[], seen: string[]) =>
    Array.from({ length: 200 }, (_, seed) =>
      pickEvents(events, day, { random: seed * 1000, seen, due: [] }, rainy),
    )
  const events = [anEvent("dry", { dry: true }), ...named("any")]

  it("never comes on the others, on which all the rest may", () => {
    const wet = onDay(planned[0], events, []).flatMap(({ due }) => idsOn(due))
    expect([...new Set(wet)]).toEqual(["any"])
    const fine = onDay(fromDay, events, []).flatMap(({ due }) => idsOn(due))
    expect(new Set(fine)).toEqual(new Set(["any", "dry"]))
  })

  it("isn't passed over for it: all that was seen waits until it was too", () => {
    for (const { due, seen } of onDay(planned[0], events, ["any"])) {
      expect(due).toEqual([])
      expect(seen).toEqual(["any"])
    }
  })

  it("is to be seen first on a day that is dry", () => {
    const comes = { in: "dry", after: { from: 1, to: 2 } }
    const both = [
      ...[anEvent("dry", { dry: true, fromDay: planned[0] })],
      ...[anEvent("late", { fromDay: 9 }), anEvent("in", { comes })],
      anEvent("later", { comes, fromDay: planned[1] }),
    ]
    expect(firstDayOf(both, "dry", rainy)).toBe(planned[0] + 1)
    expect(firstDayOf(both, "in", rainy)).toBe(planned[0] + 1)
    expect(firstDayOf(both, "later", rainy)).toBe(planned[1] + 1)
    expect(firstDayOf(both, "late", rainy)).toBe(9)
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
    const { due, seen } = pickAsked(events, "a", 3, drawn, CONFIG)
    expect(idsOn(due)).toEqual(["a"])
    expect(due[0].at).toBeGreaterThanOrEqual(3 * DAY + 9 * HOUR)
    expect(due[0].at).toBeLessThan(3 * DAY + 18 * HOUR)
    expect(seen).toEqual(["b", "a"])
    expect(pickAsked(events, "b", 3, drawn, CONFIG).seen).toEqual(["b"])
  })

  it("brings what it comes in the course of too", () => {
    const comes = { in: "rain", after: { from: 60, to: 180 } }
    const events = [anEvent("power", { comes }), ...named("rain")]
    expect(idsOn(pickAsked(events, "power", 3, drawn, CONFIG).due)).toEqual([
      ...["rain", "power"],
    ])
  })

  it("fails for one that isn't in the list", () => {
    expect(() => pickAsked(named("a"), "nope", 3, drawn, CONFIG)).toThrow(
      "nope",
    )
  })
})

describe("what only comes in planned rain", () => {
  const leaks = anEvent("leaks", { comes: { inRain: { from: 45, to: 90 } } })
  const spells = CONFIG.weather
  const lastDay = Math.max(...spells.map(({ from }) => Math.floor(from / DAY)))

  it("comes on days with some, soon after it has begun, and on no other", () => {
    const seeds = Array.from({ length: 40 }, (_, seed) => seed + 1)
    const all = seeds.flatMap((seed) => daysOf([leaks], 20, seed).flat())
    expect(all.length).toBeGreaterThan(20)
    for (const { at } of all)
      expect(spells.some(({ from }) => at >= from + 45 && at < from + 90)).toBe(
        true,
      )
  })

  it("holds up nothing else once all of that was seen", () => {
    const days = daysOf([leaks, ...named("a", "b")], 60, 1, lastDay + 1)
    expect(days.flatMap(idsOn).length).toBeGreaterThan(20)
  })

  it("has the next day with rain as its first one", () => {
    const { from } = spells.at(-1)!
    const late = { ...leaks, fromDay: Math.floor(from / DAY) }
    expect(firstDayOf([late], "leaks", CONFIG)).toBe(late.fromDay)
    expect(needsRainOn([leaks], "leaks", late.fromDay, CONFIG)).toBe(false)
    expect(needsRainOn([leaks], "leaks", lastDay + 1, CONFIG)).toBe(true)
    expect(needsRainOn(named("a"), "a", lastDay + 1, CONFIG)).toBe(false)
  })

  it("can be asked for on such a day alone", () => {
    const drawn: Drawn = { random: 1, seen: [], due: [] }
    const { due } = pickAsked([leaks], "leaks", lastDay, drawn, CONFIG)
    expect(idsOn(due)).toEqual(["leaks"])
    expect(() =>
      pickAsked([leaks], "leaks", lastDay + 1, drawn, CONFIG),
    ).toThrow("rain")
  })
})

it("knows of those that need the kitchen only on days on which it is open", () => {
  const events = [
    anEvent("anywhere"),
    anEvent("in-kitchen", { needs: "kitchen" }),
  ]
  const idsWith = (kitchen: Parameters<typeof possibleOn>[1], day: number) =>
    possibleOn(events, kitchen, day).map(({ id }) => id)
  expect(idsWith(null, 9)).toEqual(["anywhere"])
  expect(idsWith({ opensOn: 5 }, 4)).toEqual(["anywhere"])
  expect(idsWith({ opensOn: 5 }, 5)).toEqual(["anywhere", "in-kitchen"])
})
