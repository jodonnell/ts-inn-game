import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { stepTroubles } from "@/src/sim/troubles"
import { weatherIn } from "@/src/sim/weather"
import { isStuck } from "@/src/sim/walking"
import { distance, roomAt } from "@/src/sim/world"
import { guestIn } from "./downstairs"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { NINE, STORM, stormyMorning, untilStormy } from "./stormyDay"

const { troubles: rules, stormIn } = CONFIG

/** What is drawn on many days of some games. */
const DRAWN = [1, 2, 3, 4, 5].flatMap((seed) => {
  let state = createGame(world, { seed, players: ["ann"] })
  return Array.from({ length: 60 }, (_, i) => {
    const morning = at(state, (rules.fromDay + i) * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state.troubles
  })
})
const stormy = DRAWN.filter((troubles) => troubles.stormIn)

describe("a day on which nobody goes out", () => {
  it("comes on some later days, about as often as it says", () => {
    const share = (100 * stormy.length) / DRAWN.length
    expect(share).toBeGreaterThan(rules.stormIn.percent * 0.5)
    expect(share).toBeLessThan(rules.stormIn.percent * 1.6)
    expect(DRAWN.every(({ day }) => day >= rules.fromDay)).toBe(true)
  })

  it("storms from before anybody goes out, as hard as on the first day, and is over by the evening", () => {
    for (const troubles of stormy) {
      const { from, until } = troubles.rain!
      const midnight = troubles.day * DAY
      expect(from).toBeLessThan(midnight + stormIn.comes.from)
      expect(until).toBeGreaterThan(midnight + stormIn.comes.to)
      expect(until).toBeLessThanOrEqual(midnight + CONFIG.bedtime.from)
      const noon = stepsIn((from + until) / 2 - CONFIG.startMinute, CONFIG)
      expect(minutesAt(noon, CONFIG)).toBeGreaterThan(from)
      expect(weatherIn({ troubles }, CONFIG)(noon)).toBe(1)
      expect(troubles.cutAt).toBeUndefined()
      expect(troubles.mouseAt).toBeUndefined()
    }
  })

  it("has a few people come in for shelter, one after another", () => {
    for (const { day, stormIn: { due } = { due: [] } } of stormy) {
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

  it("must be one with rain, and with nobody to come on another", () => {
    const day = 1
    const noon = day * DAY + 12 * HOUR
    const of = (troubles: Partial<GameState["troubles"]>): GameState => ({
      ...at(fridayNight(world), noon),
      troubles: { random: 1, day, ...troubles },
    })
    const rain = { from: noon - 5 * HOUR, until: noon + 5 * HOUR }
    const fine = of({ rain, stormIn: { due: [noon + 1] } })
    expect(stateOf(fine, world)).toBe(fine)
    for (const wrong of [
      of({ stormIn: { due: [] } }),
      of({ rain, stormIn: { due: [noon + DAY] } }),
      of({ rain, stormIn: { due: Array(20).fill(noon + 1) } }),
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
    const { stormIn: _, ...rainy } = start.troubles
    void _
    const wet = { ...start, troubles: rainy }
    expect(plansUntil(wet, NINE + HOUR)).toContain("goOut")
  })

  it("don't go for a walk either, until it is over", () => {
    const noon = NINE + 3 * HOUR
    const start = stormyMorning({ minutes: noon })
    const { stormIn: _, ...rainy } = start.troubles
    void _
    expect(plansUntil({ ...start, troubles: rainy }, noon + 60)).toContain(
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
      troubles: {
        ...{ ...start.troubles, day: 3 },
        rain: { from: STORM.from + DAY, until: later },
      },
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
    expect(last.troubles.stormIn!.due).toEqual([])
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
  })
})
