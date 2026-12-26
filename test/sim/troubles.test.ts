import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { laterDay } from "@/src/sim/laterDay"
import { isLoose } from "@/src/sim/mice"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf, needsRainOn, type LaterEvent } from "@/src/sim/pickEvents"
import {
  comingTomorrow,
  stepTrouble,
  stepTroubles,
  withAsked,
} from "@/src/sim/troubles"
import { withKitchen } from "@/src/sim/tryingOut"
import { forecastFor } from "@/src/sim/weather"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf, NO_STORIES } from "./saturday"

const { troubles: rules } = CONFIG
/** From its first later day on, so many. */
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

const eventOf = (id: string): LaterEvent =>
  LATER_EVENTS.find((each) => each.id === id)!
/** When one that comes by itself may, in minutes after midnight. */
const timesOf = (id: string) => {
  const { comes } = eventOf(id)
  if ("in" in comes || "inRain" in comes)
    throw new Error(`${id} never comes by itself`)
  return comes
}
/** When something begins on the day of a state, if it does. */
const dueIn = ({ troubles }: GameState, id: string) =>
  troubles.due.find((each) => each.id === id)?.at

/** Every state for so many minutes. */
const played = (start: GameState, minutes: number) => {
  const states = [start]
  for (let i = 0; i < stepsIn(minutes, CONFIG); i += 1)
    states.push(tick(world, states.at(-1)!, {}))
  return states
}
/** The keys of an inn without guests. */
const allOnRack = ({ keys }: GameState): GameState["keys"] =>
  Object.fromEntries(Object.keys(keys).map((room) => [room, "rack"]))

/** What is drawn on each of these days, of one game without the stories of many days. */
const drawnOn = (
  seed: number,
  days = DAYS,
  change: Partial<GameState> = {},
): GameState[] => {
  let state: GameState = {
    ...createGame(world, { seed, players: ["ann"] }),
    ...change,
  }
  return days.map((day) => {
    const morning = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, NO_STORIES) }
    return state
  })
}
const miceOn = (states: readonly GameState[]) =>
  states.flatMap((state) => dueIn(state, "mouse") ?? [])
describe("what goes wrong on later days", () => {
  it("is nothing on the first days, whose own story that is", () => {
    for (let day = 0; day < rules.fromDay; day += 1) {
      const [{ troubles }] = drawnOn(1, [day])
      expect(troubles.due).toEqual([])
      expect(troubles.day).toBe(-1)
    }
  })

  it("begins at noon on Saturday, the second day", () => {
    const saturdays = Array.from(
      { length: 300 },
      (_, seed) => drawnOn(seed, [1])[0],
    )
    const times = miceOn(saturdays)
    expect(times.length).toBeGreaterThan(20)
    expect(Math.min(...times)).toBeGreaterThanOrEqual(DAY + 12 * HOUR)
  })

  it("is two things on Saturday, but not the hardest, and one in the evening at most", () => {
    const saturdays = Array.from({ length: 100 }, (_, seed) =>
      drawnOn(seed, [1])[0].troubles.due.map(({ id }) => id),
    )
    for (const ids of saturdays) expect(ids).toHaveLength(2)
    const come = new Set(saturdays.flat())
    for (const id of ["mouse", "shoe", "toddler", "priscilla"])
      expect(come).toContain(id)
    for (const id of ["thief", "sleepwalker", "broken-bed"])
      expect(come).not.toContain(id)
    const evening = ["toddler", "priscilla"]
    for (const ids of saturdays)
      expect(ids.filter((id) => evening.includes(id)).length).toBeLessThan(2)
  })

  it("is drawn once a day, and the same in the same game", () => {
    const [first, ...others] = drawnOn(1)
    expect(first.troubles.day).toBe(DAYS[0])
    const later = at(first, DAYS[0] * DAY + 12 * HOUR)
    expect(stepTroubles(world, later, CONFIG).troubles).toBe(first.troubles)
    expect(others.at(-1)!.troubles.day).toBe(DAYS.at(-1))
    expect(drawnOn(1)).toEqual(drawnOn(1))
    expect(miceOn(drawnOn(2))).not.toEqual(miceOn(drawnOn(1)))
  })

  it("has something on every dry day, and never more than two", () => {
    const days = [1, 2, 3].flatMap((seed) => drawnOn(seed))
    for (const { troubles } of days) {
      expect(troubles.due.length).toBeLessThanOrEqual(2)
      if (forecastFor(troubles.day, CONFIG) === null)
        expect(troubles.due).not.toEqual([])
    }
  })

  it("can be told the evening before", () => {
    const evenings = drawnOn(1).map((state) =>
      at(state, state.troubles.day * DAY + 22 * HOUR),
    )
    evenings.slice(1).forEach(({ troubles }, i) => {
      expect(comingTomorrow(world, evenings[i], NO_STORIES)).toEqual(
        troubles.due,
      )
    })
    const friday = createGame(world, { seed: 1, players: ["ann"] })
    const late = { ...CONFIG, troubles: { ...rules, fromDay: 2 } }
    expect(comingTomorrow(world, friday, late)).toEqual([])
  })

  it("is kept by a save, and must be of its day", () => {
    const night = fridayNight(world)
    const due = [{ id: "mouse", at: DAY + 600 }]
    const of = (troubles: Partial<GameState["troubles"]>) => {
      const later = at(night, DAY + 12 * HOUR)
      const known = { random: 1, day: 1, due, seen: ["mouse"] }
      return { ...later, troubles: { ...known, ...troubles } }
    }
    const fine = of({})
    expect(stateOf(fine, world)).toBe(fine)
    const read = readSave(writeSave(fine), { world })
    expect(read).toMatchObject({ ok: true, state: { troubles: fine.troubles } })
    // The code of a long game has no room for the names of all that was seen.
    expect(writeSave(fine)).not.toContain('"mouse"')
    for (const wrong of [
      of({ day: 2 }),
      of({ due: [{ id: "nope", at: DAY + 600 }] }),
      of({ due: [{ id: "mouse", at: 2 * DAY + 600 }] }),
      of({ due: [...due, ...due] }),
      of({ seen: ["nope"] }),
      of({ seen: ["mouse", "mouse"] }),
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})

describe("a mouse on a later day", () => {
  const day = 2
  const mouseAt = day * DAY + 12 * HOUR
  const [HOME] = Object.keys(fridayNight(world).mice)
  const LOBBY = roomAt(world, world.desk)
  const before = (mice: GameState["mice"] = { [HOME]: "gone" }): GameState => {
    const night = at(fridayNight(world), mouseAt - 1)
    const due = [{ id: "mouse", at: mouseAt }]
    const troubles = { random: 1, day, due, seen: ["mouse"] }
    return { ...night, guests: [], keys: allOnRack(night), mice, troubles }
  }

  it("comes on some days, and by day", () => {
    // Of several games, as the more events there are, the seldomer each comes
    const all = [1, 2, 3, 4, 5, 6]
      .flatMap((seed) => drawnOn(seed))
      .filter((state) => miceOn([state]).length > 0)
    expect(all.length).toBeGreaterThan(10)
    for (const state of all) {
      const comes = dueIn(state, "mouse")! - state.troubles.day * DAY
      expect(comes).toBeGreaterThanOrEqual(timesOf("mouse").from)
      expect(comes).toBeLessThan(timesOf("mouse").to)
    }
  })

  it("never comes on a day for which rain or thunder is planned", () => {
    const planned = DAYS.filter((day) => forecastFor(day, CONFIG) !== null)
    expect(planned.length).toBeGreaterThan(0)
    const seeds = Array.from({ length: 60 }, (_, seed) => seed)
    expect(seeds.flatMap((seed) => miceOn(drawnOn(seed, planned)))).toEqual([])
    // Though it would on some of them, if they were dry
    const dry = planned.map((day) => day + DAYS.length)
    expect(
      seeds.flatMap((seed) => miceOn(drawnOn(seed, dry))).length,
    ).toBeGreaterThan(0)
  })

  it.each(["gone", "notYet"] as const)(
    "comes in by the front door and is about until it is chased out: %s before",
    (was) => {
      const states = played(before({ [HOME]: was }), 4)
      expect(states[0].mice[HOME]).toBe(was)
      const came = states.findIndex(({ mice }) => isLoose(mice[HOME]))
      expect(minutesOf(states[came])).toBeGreaterThanOrEqual(mouseAt)
      expect(minutesOf(states[came - 1])).toBeLessThan(mouseAt)
      expect(stateOf(states[came], world)).toBe(states[came])
      for (const { mice } of states.slice(came)) {
        const mouse = mice[HOME]
        if (!isLoose(mouse)) throw new Error("It is gone by itself")
        expect(roomAt(world, mouse.place)).toBe(LOBBY)
      }
    },
  )

  it("doesn't come in once the inn has a cat", () => {
    const states = played({ ...before(), innOwns: ["cat"] }, 4)
    expect(minutesOf(states.at(-1)!)).toBeGreaterThan(mouseAt)
    for (const { mice } of states) expect(mice[HOME]).toBe("gone")
  })

  it("comes beside one that has come for the rubbish, whosever room it is", () => {
    const [OTHER] = Object.keys(world.guestRooms).filter(
      (room) => room !== HOME,
    )
    const place = world.guestRooms[HOME].guestDestination
    const nested = { place, random: 3, sits: 1, nested: true } as const
    for (const room of [HOME, OTHER]) {
      const mice = { [HOME]: "gone" as const, [room]: nested }
      const end = played(before(mice), 4).at(-1)!
      const loose = Object.values(end.mice).filter(isLoose)
      expect(loose).toHaveLength(2)
      expect(loose.filter((mouse) => mouse.nested)).toHaveLength(1)
      expect(stateOf(end, world)).toBe(end)
    }
  })

  it("comes once, and not on another day", () => {
    const start = before()
    const later = at(start, mouseAt + 1)
    expect(played(later, 3).at(-1)!.mice[HOME]).toBe("gone")
    const none = { ...start.troubles, due: [] }
    const quiet = played({ ...start, troubles: none }, 3)
    expect(quiet.at(-1)!.mice[HOME]).toBe("gone")
  })
})

describe("the list of what may go wrong", () => {
  const ids = LATER_EVENTS.map(({ id }) => id)

  it("names each once, and speaks only of those that are in it", () => {
    expect(new Set(ids).size).toBe(ids.length)
    for (const { comes, notWith = [] } of LATER_EVENTS)
      expect(ids).toEqual(
        expect.arrayContaining([
          ...notWith,
          ...("in" in comes ? [comes.in] : []),
        ]),
      )
  })

  it("never has a bed break on the night of a sleepwalker", () => {
    const both = ["sleepwalker", "broken-bed"]
    const nights = [1, 2, 3, 4, 5]
      .flatMap((seed) => drawnOn(seed))
      .map((state) => both.filter((id) => dueIn(state, id) !== undefined))
    for (const id of both)
      expect(nights.some((ids) => ids.includes(id))).toBe(true)
    expect(nights.filter((ids) => ids.length > 1)).toEqual([])
  })

  it("has what needs the kitchen come only once that is open", () => {
    const needy = LATER_EVENTS.filter(({ needs }) => needs === "kitchen")
    const comeWith = (kitchen: GameState["kitchen"]) =>
      [1, 2]
        .map((seed) => drawnOn(seed, DAYS, { kitchen }))
        .flat()
        .filter((state) =>
          needy.some(({ id }) => dueIn(state, id) !== undefined),
        )
    expect(comeWith(null)).toEqual([])
    expect(comeWith({ opensOn: 1 })).not.toEqual([])
  })

  it.each(LATER_EVENTS)(
    "has $id come within a day, on none of the first ones",
    (event) => {
      const { weight, fromDay, comes } = event
      expect(Number.isInteger(weight) && weight > 0).toBe(true)
      expect(fromDay).toBeGreaterThanOrEqual(rules.fromDay)
      const { from, to } =
        "in" in comes ? comes.after : "inRain" in comes ? comes.inRain : comes
      expect(from).toBeLessThan(to)
      if ("in" in comes || "inRain" in comes) return
      expect(from).toBeGreaterThan(CONFIG.newDay)
      expect(to).toBeLessThanOrEqual(DAY + CONFIG.newDay)
    },
  )

  it.each(ids)("begins with %s on a day for which it is asked", (id) => {
    const next = rules.fromDay + 1
    const day = needsRainOn(LATER_EVENTS, id, next, CONFIG)
      ? firstDayOf(LATER_EVENTS, id, CONFIG)
      : next
    const friday = fridayNight(world)
    const needs = LATER_EVENTS.find((event) => event.id === id)!.needs
    const night = at(
      needs === "kitchen" ? withKitchen(world, friday) : friday,
      day * DAY + CONFIG.newDay + 1,
    )
    const asked = withAsked(night, id, day, CONFIG)
    expect(asked.troubles.day).toBe(day)
    expect(stateOf(asked, world)).toBe(asked)
    const read = readSave(writeSave(asked), { world })
    expect(read).toMatchObject({ state: { troubles: asked.troubles } })
    // Nothing else is drawn for that day.
    const { troubles } = tick(world, asked, {})
    expect(troubles).toEqual(asked.troubles)
    const begins = at(asked, dueIn(asked, id)!)
    const before = { ...begins, step: begins.step - 1 }
    expect(stepTrouble(world, before, CONFIG)).toBe(before)
    const begun = stepTrouble(world, begins, CONFIG)
    expect(begun).not.toBe(begins)
    if (stateOf(begins, world)) expect(stateOf(begun, world)).toBe(begun)
  })

  it("never has two on a day that both decide who gets which room", () => {
    const deciding = [
      ...["reservation", "double-booked", "ostranders", "wrong-hook"],
      "room-numbers",
    ]
    const pairs = deciding.flatMap((one, i) =>
      deciding.slice(i + 1).map((other) => [one, other] as const),
    )
    for (const [one, other] of pairs) {
      const [{ notWith: ofOne = [] }, { notWith: ofOther = [] }] = [
        eventOf(one),
        eventOf(other),
      ]
      expect(ofOne.includes(other) || ofOther.includes(one)).toBe(true)
    }
    const days = [1, 2, 3, 4, 5].flatMap((seed) => drawnOn(seed))
    for (const { troubles } of days)
      expect(
        troubles.due.filter(({ id }) => deciding.includes(id)).length,
      ).toBeLessThan(2)
  })

  it("fills the lobby with one crowd a day at the most", () => {
    const crowds = ["tour-bus", "nap-convention", "surprise-party", "wedding"]
    const days = [1, 2, 3, 4].flatMap((seed) => drawnOn(seed))
    const came = days.map(({ troubles }) =>
      troubles.due.filter(({ id }) => crowds.includes(id)),
    )
    expect(Math.max(...came.map(({ length }) => length))).toBe(1)
    expect(new Set(came.flat().map(({ id }) => id)).size).toBe(crowds.length)
  })

  it.each(ids)("leaves a right state in each step as %s begins", (id) => {
    const begun = laterDay(world, { seed: 1, players: ["ann"], event: id })
    const until = dueIn(begun, id)! + 2
    let state = begun
    while (minutesOf(state) < until) {
      state = tick(world, state, {})
      expect(stateOf(state, world)).toBe(state)
    }
  })

  it.each(ids)("leaves a right state if nobody is there as %s begins", (id) => {
    const day = rules.fromDay + 1
    const night = at(fridayNight(world), day * DAY + CONFIG.newDay + 1)
    const empty = { ...night, guests: [], keys: allOnRack(night) }
    const asked = withAsked(empty, id, day, CONFIG)
    // Every other minute begins between two steps.
    for (const comes of [0, 1].map((later) => dueIn(asked, id)! + later)) {
      const before: GameState = {
        ...at(asked, comes - 1),
        troubles: { ...asked.troubles, due: [{ id, at: comes }] },
      }
      expect(stateOf(before, world)).toBe(before)
      for (const state of played(before, 2))
        expect(stateOf(state, world)).toBe(state)
    }
  })

  it("can't be asked for anything on the first days", () => {
    const night = fridayNight(world)
    expect(() => withAsked(night, "mouse", rules.fromDay - 1, CONFIG)).toThrow(
      "day",
    )
  })
})

describe("the numbers of rooms on a later day", () => {
  const day = 2
  const numbersAt = day * DAY + 11 * HOUR
  const before = (): GameState => {
    const night = at(fridayNight(world), numbersAt - 1)
    const due = [{ id: "room-numbers", at: numbersAt }]
    const troubles = { random: 1, day, due, seen: ["room-numbers"] }
    return { ...night, guests: [], keys: allOnRack(night), troubles }
  }

  it("fall once then, all of them", () => {
    const states = played(before(), 4)
    const count = ({ numbers }: GameState) => Object.keys(numbers).length
    const fell = states.findIndex((state) => count(state) > 0)
    expect(count(states[fell])).toBe(Object.keys(world.guestRooms).length)
    expect(minutesOf(states[fell])).toBeGreaterThanOrEqual(numbersAt)
    expect(minutesOf(states[fell - 1])).toBeLessThan(numbersAt)
    expect(stateOf(states[fell], world)).toBe(states[fell])
    const hung = played({ ...states[fell], numbers: {} }, 2)
    expect(count(hung.at(-1)!)).toBe(0)
  })
})
