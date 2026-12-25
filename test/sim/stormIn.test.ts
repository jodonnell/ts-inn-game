import { describe, expect, it } from "vitest"
import { writeSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest, StormIn } from "@/src/sim/state"
import { rainIn } from "@/src/sim/storm"
import { isInProtest } from "@/src/sim/fedUp"
import { laterDay } from "@/src/sim/laterDay"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { pickEvents } from "@/src/sim/pickEvents"
import { tick } from "@/src/sim/tick"
import { stepTrouble, withAsked } from "@/src/sim/troubles"
import { forecastFor } from "@/src/sim/weather"
import { isStuck } from "@/src/sim/walking"
import { distance, roomAt } from "@/src/sim/world"
import { guestIn } from "./downstairs"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { NINE, STORM, stormyMorning, untilStormy } from "./stormyDay"

const { troubles: rules, stormIn } = CONFIG

/** Such storms, as they begin in many games. */
const BEGUN = Array.from({ length: 30 }, (_, seed) => {
  const day = rules.fromDay + (seed % 5)
  const night = at(fridayNight(world, { seed }), day * DAY + CONFIG.newDay + 1)
  const asked = withAsked(night, "storm-in", day, CONFIG)
  const [{ at: begins }] = asked.troubles.due
  const state = stepTrouble(world, at(asked, begins), CONFIG)
  return { day, state, storm: state.stormIn! }
})

describe("a day on which nobody goes out", () => {
  it("storms from before anybody goes out, as hard as on the first day, and is over by the evening", () => {
    for (const { day, state, storm } of BEGUN) {
      const { from, until } = storm
      const midnight = day * DAY
      expect(from).toBeLessThan(midnight + stormIn.comes.from)
      expect(until).toBeGreaterThan(midnight + stormIn.comes.to)
      expect(until).toBeLessThanOrEqual(midnight + CONFIG.bedtime.from)
      const noon = stepsIn((from + until) / 2 - CONFIG.startMinute, CONFIG)
      expect(rainIn(state, noon, CONFIG)).toBe(1)
      const over = stepsIn(until + 1 - CONFIG.startMinute, CONFIG)
      expect(rainIn({ stormIn: storm }, over, CONFIG)).toBe(
        rainIn({ stormIn: null }, over, CONFIG),
      )
    }
  })

  it("has a few people come in for shelter, one after another", () => {
    const counts = BEGUN.map(({ storm }) => storm.due.length)
    expect(new Set(counts).size).toBeGreaterThan(1)
    for (const { day, storm } of BEGUN) {
      const { due } = storm
      expect(due.length).toBeGreaterThanOrEqual(stormIn.shelter.from)
      expect(due.length).toBeLessThan(stormIn.shelter.to)
      due.forEach((each, i) => {
        expect(each).toBeGreaterThanOrEqual(day * DAY + stormIn.comes.from)
        expect(each).toBeLessThan(day * DAY + stormIn.comes.to)
        if (i > 0)
          expect(each - due[i - 1]).toBeGreaterThanOrEqual(stormIn.apart)
      })
    }
  })

  it("never has any weather planned", () => {
    const events = LATER_EVENTS.filter(({ id }) => id === "storm-in")
    const days = Array.from({ length: 10 }, (_, i) => rules.fromDay + i)
    const planned = days.filter((day) => forecastFor(day, CONFIG) !== null)
    expect(planned.length).toBeGreaterThan(0)
    const sure = { first: 100, rises: 0, most: 100 }
    const always = { ...CONFIG, troubles: { ...rules, some: sure } }
    const nothing = { random: 1, seen: [], due: [] }
    const comesOn = (day: number) =>
      pickEvents(events, day, nothing, always).due.length > 0
    expect(days.filter(comesOn)).toEqual(
      days.filter((day) => !planned.includes(day)),
    )
  })

  it("is refused by a save if it can't be so", () => {
    const noon = DAY + 12 * HOUR
    const of = (change: Partial<StormIn>): GameState => ({
      ...at(fridayNight(world), noon),
      stormIn: {
        ...{ random: 1, from: noon - 5 * HOUR, until: noon + 5 * HOUR },
        ...{ due: [noon + 1], ...change },
      },
    })
    const fine = of({})
    expect(stateOf(fine, world)).toBe(fine)
    for (const wrong of [
      of({ until: noon - 6 * HOUR }),
      of({ from: noon + 1 }),
      of({ due: [noon + DAY] }),
      of({ due: Array<number>(20).fill(noon + 1) }),
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})

describe("guests while it storms all day", () => {
  const plansUntil = (start: GameState, minutes: number) => [
    ...new Set(
      untilStormy(start, (state) => minutesOf(state) >= minutes).map(
        (state) => guestIn(state).plan,
      ),
    ),
  ]
  const outing = { at: NINE + 5, lasts: 3 * HOUR }

  it("call off what they had planned for a vacation", () => {
    const change = { purpose: "vacation", outing } as const
    const start = stormyMorning({ change })
    expect(plansUntil(start, NINE + HOUR)).not.toContain("goOut")
    // It is the storm that keeps them.
    const wet = { ...start, stormIn: null }
    expect(plansUntil(wet, NINE + HOUR)).toContain("goOut")
  })

  it("don't go for a walk either, until it is over", () => {
    const noon = NINE + 3 * HOUR
    const start = stormyMorning({ minutes: noon })
    expect(plansUntil({ ...start, stormIn: null }, noon + 60)).toContain(
      "goOut",
    )
    const states = untilStormy(start, (state) => minutesOf(state) > STORM.until)
    expect(states.map((state) => guestIn(state).plan)).not.toContain("goOut")
  })

  it("go to work all the same", () => {
    // Friday's guests work again from Monday on.
    const monday = NINE + DAY
    const start = stormyMorning({ minutes: monday })
    const later = STORM.until + DAY
    const works = {
      ...start,
      troubles: { ...start.troubles, day: 3 },
      stormIn: { ...start.stormIn!, from: STORM.from + DAY, until: later },
      guests: start.guests.map((guest) => ({
        ...{ ...guest, purpose: "work" as const, decided: 3 },
        outing: { ...outing, at: monday + 1 },
      })),
    }
    expect(plansUntil(works, monday + 30)).toContain("goOut")
  })
})

/** Who has no room, and came in for shelter. */
const sheltering = ({ guests }: GameState) =>
  guests.filter(({ shelters }) => shelters)
const isDown = ({ plan }: Guest) => plan === "sit" || plan === "stand"

describe("where one can stand about in the lobby", () => {
  it("is clear of all that stands there, of the ways through it and of each other", () => {
    const { spots = [], seats, desk } = world
    const lobby = roomAt(world, desk)
    const tile = CONFIG.unitsPerTile
    expect(spots.length).toBeGreaterThanOrEqual(5)
    const ways = world.rooms[lobby].doors.map(({ to }) => to.room)
    expect(ways.length).toBeGreaterThan(0)
    spots.forEach(({ beside, down }, i) => {
      expect(down).toEqual(beside)
      expect(roomAt(world, beside)).toBe(lobby)
      expect(isStuck(beside, world.rooms[lobby], CONFIG)).toBe(false)
      const others = [
        ...spots.filter((_, j) => j !== i).map((each) => each.beside),
        ...seats.map((each) => each.beside),
      ]
      for (const other of others)
        expect(distance(beside, other)).toBeGreaterThanOrEqual(tile)
    })
  })
})

describe("people who come in for shelter", () => {
  const due = [0, 1, 2, 3, 4, 5, 6].map((i) => NINE + 1 + 20 * i)
  const start = stormyMorning({ due: due.slice(0, 5) })
  const states = untilStormy(
    start,
    (state) => minutesOf(state) >= NINE + 3 * HOUR,
  )
  const last = states.at(-1)!

  it("walk in from the street, leave mud, and take the seats", () => {
    expect(last.stormIn!.due).toEqual([])
    expect(sheltering(last)).toHaveLength(5)
    expect(sheltering(last).every(isDown)).toBe(true)
    expect(last.mud.length).toBeGreaterThan(3)
    const [first] = sheltering(states.find((each) => sheltering(each)[0])!)
    expect(roomAt(world, first.place)).toBe(roomAt(world, world.wayOut!))
    expect(first.room).toBeNull()
    const seats = last.guests.flatMap(({ seat }) => seat ?? [])
    expect(new Set(seats).size).toBe(seats.length)
  })

  it("make states that can be saved and sent", () => {
    for (const state of states.filter((_, i) => i % 10 === 0))
      expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(last), { world })).toMatchObject({ ok: true })
  })

  it("leave no seat for some, who stand about until one is free", () => {
    const rooms = ["room-2", "room-3", "room-4"]
    const crowded = untilStormy(
      stormyMorning({ rooms, due: due.slice(0, 5) }),
      ({ guests }) => guests.filter(isDown).length === 8,
    )
    const full = crowded.at(-1)!
    const standing = full.guests.filter(({ plan }) => plan === "stand")
    expect(standing).toHaveLength(8 - world.seats.length)
    expect(stateOf(full, world)).toBe(full)
    // One of those who sit is gone.
    const [sits] = sheltering(full).filter(({ plan }) => plan === "sit")
    const guests = full.guests.filter((each) => each !== sits)
    const after = untilStormy(
      { ...full, guests },
      (state) =>
        state.guests.filter(({ plan }) => plan === "stand").length ===
          standing.length - 1 &&
        state.guests.every(({ plan }) => plan !== "goSit"),
    )
    expect(minutesOf(after.at(-1)!)).toBeLessThan(minutesOf(full) + 30)
  })

  it("leave once it is over, and nobody is left standing", () => {
    const late = STORM.until - 5
    const ends = untilStormy(
      at(last, late),
      (state) =>
        minutesOf(state) > STORM.until && sheltering(state).length === 0,
    )
    expect(minutesOf(ends.at(-1)!)).toBeLessThan(STORM.until + HOUR)
    expect(
      ends.some((state) =>
        sheltering(state).some(({ plan }) => plan === "leave"),
      ),
    ).toBe(true)
    expect(ends.at(-1)!.payments).toEqual(last.payments)
    expect(ends.at(-1)!.stormIn).toBeNull()
  })
})

it("begins a game to try it out as it storms, and soon enough they complain", () => {
  let state = laterDay(world, { seed: 1, players: ["p1"], event: "storm-in" })
  expect(stateOf(state, world)).toBe(state)
  const { from, until, due } = state.stormIn!
  expect(minutesOf(state)).toBeGreaterThan(from)
  expect(minutesOf(state)).toBeLessThan(due[0])
  const residents = state.guests.length
  expect(residents).toBeGreaterThan(1)
  // Nobody sees to anybody.
  let most = 0
  while (!state.guests.some(isInProtest)) {
    state = tick(world, state, {})
    most = Math.max(most, state.guests.length)
    expect(minutesOf(state)).toBeLessThan(until)
  }
  expect(most).toBeGreaterThan(residents)
  expect(stateOf(state, world)).toBe(state)
})

it("has a save code that fits in a message at any time of such a day", async () => {
  let state = laterDay(world, {
    ...{ seed: 4, players: ["ann", "bob"], event: "storm-in" },
  })
  const { until: over } = state.stormIn!
  let most = 0
  while (minutesOf(state) < over) {
    state = tick(world, state, {})
    if (state.step % 200 > 0) continue
    most = Math.max(most, (await writeSaveCode(state))!.length)
  }
  // As in longGames.test.ts
  expect(most).toBeLessThan(2000)
})
