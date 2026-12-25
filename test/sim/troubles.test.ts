import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cutStrikes } from "@/src/sim/lightning"
import { isLoose } from "@/src/sim/mice"
import { isPowerOut } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stormStrengthAt } from "@/src/sim/storm"
import { tick } from "@/src/sim/tick"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import type { LaterEvent } from "@/src/sim/pickEvents"
import {
  comingTomorrow,
  stepTrouble,
  stepTroubles,
  withAsked,
} from "@/src/sim/troubles"
import { weatherIn } from "@/src/sim/weather"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"

const { troubles: rules } = CONFIG
const { rain } = rules
/** From its first later day on, so many. */
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

const eventOf = (id: string): LaterEvent =>
  LATER_EVENTS.find((each) => each.id === id)!
/** When one that comes by itself may, in minutes after midnight. */
const timesOf = (id: string) => {
  const { comes } = eventOf(id)
  if ("in" in comes) throw new Error(`${id} never comes by itself`)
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

/** The state once a player has held E at the fuse box for as long as it takes. */
const workAfterwards = (state: GameState): GameState => {
  const { x, y, width, height } = world.fuseBox!
  const place = {
    x: x + width / 2,
    y: y + height + CONFIG.playerHalfSize + 1,
  }
  const [ann] = state.players
  let now: GameState = { ...state, players: [{ ...ann, place }] }
  now = tick(world, now, { ann: PRESS })
  for (let i = 1; isPowerOut(now); i += 1) {
    if (i > 2 * CONFIG.power.workSteps) throw new Error("It stays dark")
    now = tick(world, now, { ann: HOLD })
  }
  return now
}

/** What is drawn on each of these days, of one game. */
const drawnOn = (seed: number, days = DAYS): GameState[] => {
  let state = createGame(world, { seed, players: ["ann"] })
  return days.map((day) => {
    const morning = at(state, day * DAY + CONFIG.newDay + 1)
    state = { ...morning, ...stepTroubles(world, morning, CONFIG) }
    return state
  })
}
const rainOn = (states: readonly GameState[]) =>
  states.flatMap((state) => dueIn(state, "rain") ?? [])
/** The same day as the rain that is drawn for it begins. */
const rainingOn = (morning: GameState): GameState => {
  return stepTrouble(world, at(morning, dueIn(morning, "rain")!), CONFIG)
}

describe("what goes wrong on later days", () => {
  it("is nothing on the first days, whose own story that is", () => {
    for (let day = 0; day < rules.fromDay; day += 1) {
      const [{ troubles }] = drawnOn(1, [day])
      expect(troubles.due).toEqual([])
      expect(troubles.day).toBe(-1)
    }
  })

  it("is drawn once a day, and the same in the same game", () => {
    const [first, ...others] = drawnOn(1)
    expect(first.troubles.day).toBe(DAYS[0])
    const later = at(first, DAYS[0] * DAY + 12 * HOUR)
    expect(stepTroubles(world, later, CONFIG).troubles).toBe(first.troubles)
    expect(others.at(-1)!.troubles.day).toBe(DAYS.at(-1))
    expect(drawnOn(1)).toEqual(drawnOn(1))
    expect(rainOn(drawnOn(2))).not.toEqual(rainOn(drawnOn(1)))
  })

  it("has something on some days and nothing on others", () => {
    const days = [1, 2, 3].flatMap((seed) => drawnOn(seed))
    const quiet = days.filter(({ troubles }) => troubles.due.length === 0)
    expect(quiet.length).toBeGreaterThan(5)
    expect(quiet.length).toBeLessThan(days.length / 2)
  })

  it("has it rain by day, for as long as it says", () => {
    const wet = drawnOn(1).filter((state) => dueIn(state, "rain"))
    expect(wet.length).toBeGreaterThan(5)
    for (const state of wet) {
      const { troubles } = rainingOn(state)
      const { from, until } = troubles.rain!
      const begins = from - troubles.day * DAY
      expect(begins).toBeGreaterThanOrEqual(timesOf("rain").from)
      expect(begins).toBeLessThan(timesOf("rain").to)
      expect(until - from).toBeGreaterThanOrEqual(rain.lasts.from)
      expect(until - from).toBeLessThan(rain.lasts.to)
      expect(until).toBeLessThan((troubles.day + 1) * DAY)
    }
  })

  it("is over with its rain as the next day begins", () => {
    const wet = rainingOn(drawnOn(1).find((state) => dueIn(state, "rain"))!)
    const next = at(wet, (wet.troubles.day + 1) * DAY + CONFIG.newDay + 1)
    const { troubles } = stepTroubles(world, next, CONFIG)
    expect(troubles.day).toBe(wet.troubles.day + 1)
    expect(troubles.rain).toBeUndefined()
  })

  it("can be told the evening before", () => {
    const evenings = drawnOn(1).map((state) =>
      at(state, state.troubles.day * DAY + 22 * HOUR),
    )
    evenings.slice(1).forEach(({ troubles }, i) => {
      expect(comingTomorrow(evenings[i], CONFIG)).toEqual(troubles.due)
    })
    const friday = createGame(world, { seed: 1, players: ["ann"] })
    expect(comingTomorrow(friday, CONFIG)).toEqual([])
  })

  it("is kept by a save, and must be of its day", () => {
    const night = fridayNight(world)
    const due = [{ id: "rain", at: DAY + 600 }]
    const of = (troubles: Partial<GameState["troubles"]>) => {
      const later = at(night, DAY + 12 * HOUR)
      const known = { random: 1, day: 1, due, seen: ["mouse", "rain"] }
      return { ...later, troubles: { ...known, ...troubles } }
    }
    const fine = of({ rain: { from: DAY + 600, until: DAY + 900 } })
    expect(stateOf(fine, world)).toBe(fine)
    const read = readSave(writeSave(fine), { world })
    expect(read).toMatchObject({ ok: true, state: { troubles: fine.troubles } })
    for (const wrong of [
      of({ day: 2 }),
      of({ due: [{ id: "nope", at: DAY + 600 }] }),
      of({ due: [{ id: "rain", at: 2 * DAY + 600 }] }),
      of({ due: [...due, ...due] }),
      of({ seen: ["nope"] }),
      of({ seen: ["rain", "rain"] }),
      of({ due: [], rain: { from: DAY + 600, until: DAY + 900 } }),
      of({ rain: { from: DAY + 900, until: DAY + 600 } }),
      of({ rain: { from: 600, until: 900 } }),
      of({ rain: { from: 3 * DAY, until: 3 * DAY + 60 } }),
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})

describe("the weather of later days", () => {
  const wet = rainingOn(drawnOn(1).find((state) => dueIn(state, "rain"))!)
  const { from, until } = wet.troubles.rain!
  const strengthAt = weatherIn(wet, CONFIG)
  const stepAt = (minutes: number) =>
    stepsIn(minutes - CONFIG.startMinute, CONFIG)

  it("comes and goes evenly, and is weaker than the storm of the first day", () => {
    expect(rain.strength).toBeLessThan(stormStrengthAt(0))
    expect(strengthAt(stepAt(from) - 1)).toBe(0)
    expect(strengthAt(stepAt(until) + 1)).toBe(0)
    expect(strengthAt(stepAt((from + until) / 2))).toBe(rain.strength)
    const steps = Array.from(
      { length: stepsIn(until - from, CONFIG) },
      (_, i) => strengthAt(stepAt(from) + i),
    )
    steps.slice(1).forEach((strength, i) => {
      if (Math.abs(strength - steps[i]) > 0.01)
        expect.fail(`It changes at once after ${i}`)
    })
  })

  it("is that of the storm on the first day, and dry on a day without rain", () => {
    for (const step of [0, 1000, CONFIG.stepsPerDay])
      expect(strengthAt(step)).toBe(stormStrengthAt(step))
    const dry = drawnOn(1).find((state) => !dueIn(state, "rain"))!
    const now = dry.step - dry.playFrom!
    expect(minutesAt(now, CONFIG)).toBeGreaterThan(CONFIG.storm.over)
    for (let hour = 0; hour < 24; hour += 1)
      expect(weatherIn(dry, CONFIG)(now + stepsIn(hour * 60, CONFIG))).toBe(0)
  })
})

describe("the power on a later day", () => {
  it("is to fail on some of the days on which it rains, well within the rain", () => {
    const days = [1, 2, 3].flatMap((seed) => drawnOn(seed))
    const cuts = days.filter((state) => dueIn(state, "power") !== undefined)
    expect(cuts.length).toBeGreaterThan(3)
    expect(cuts.length).toBeLessThan(rainOn(days).length)
    for (const state of cuts) {
      const { from, until } = rainingOn(state).troubles.rain!
      expect(dueIn(state, "power")! - from).toBeGreaterThanOrEqual(rain.fades)
      expect(dueIn(state, "power")).toBeLessThan(until - rain.fades)
    }
  })

  const day = 2
  const noon = day * DAY + 12 * HOUR
  const troubles = {
    ...{ random: 1, day, seen: ["rain", "power"] },
    due: [
      { id: "rain", at: noon - 2 * HOUR },
      { id: "power", at: noon },
    ],
    rain: { from: noon - 2 * HOUR, until: noon + 3 * HOUR },
  }
  /** An empty inn, a moment before, whose power has failed on the first day too. */
  const before = (minutes = noon - 1): GameState => {
    const night = fridayNight(world)
    return {
      ...{ ...at(night, minutes), guests: [], keys: allOnRack(night) },
      ...{ power: { back: 1 }, troubles },
    }
  }
  it("goes out once then, with lightning, and is mended at the fuse box", () => {
    const states = played(before(), 4)
    const out = states.find(isPowerOut)!
    expect(isPowerOut(states[0])).toBe(false)
    expect(out.power).toEqual({ out: out.step, work: 0 })
    expect(minutesOf(out)).toBeGreaterThanOrEqual(noon)
    expect(minutesOf(states[states.indexOf(out) - 1])).toBeLessThan(noon)
    expect(cutStrikes(out, CONFIG)).toHaveLength(1)
    expect(stateOf(out, world)).toBe(out)
    const fuses = workAfterwards(out)
    expect(fuses.power).toEqual({ back: fuses.step })
    expect(played(fuses, 4).some(isPowerOut)).toBe(false)
  })

  it("is back by itself once the rain is over, if nobody has seen to it", () => {
    const { until } = troubles.rain
    const out = { out: 5, work: 0 }
    const now = before(until - 1)
    const washer = { sheets: 1, towels: 0, until: until + 5 }
    const dark = {
      ...{ ...now, power: { ...out, out: now.step - 10 } },
      laundry: { ...now.laundry, washer },
    }
    const states = played(dark, 3)
    const back = states.find((state) => !isPowerOut(state))!
    expect(minutesOf(back)).toBeGreaterThanOrEqual(until)
    expect(minutesOf(back)).toBeLessThan(until + 1)
    // What the washer had to go it still has.
    expect(back.laundry.washer!.until).toBeGreaterThan(washer.until - 1)
  })

  it("must be to fail on a day on which it rains, once it does", () => {
    const now = before()
    expect(stateOf(now, world)).toBe(now)
    const [wet, cut] = troubles.due
    const { rain: _, ...dry } = troubles
    void _
    for (const wrong of [
      { ...dry, due: [cut] },
      { ...troubles, due: [wet, { ...cut, at: wet.at - 1 }] },
    ])
      expect(stateOf({ ...now, troubles: wrong }, world)).toBeNull()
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

  it("comes on some days without rain, and by day", () => {
    const days = [1, 2, 3].flatMap((seed) => drawnOn(seed))
    const all = days.filter((state) => dueIn(state, "mouse") !== undefined)
    expect(all.length).toBeGreaterThan(10)
    for (const state of all) {
      expect(dueIn(state, "rain")).toBeUndefined()
      const comes = dueIn(state, "mouse")! - state.troubles.day * DAY
      expect(comes).toBeGreaterThanOrEqual(timesOf("mouse").from)
      expect(comes).toBeLessThan(timesOf("mouse").to)
    }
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

  it.each(LATER_EVENTS)(
    "has $id come within a day, on none of the first ones",
    (event) => {
      const { weight, fromDay, comes } = event
      expect(Number.isInteger(weight) && weight > 0).toBe(true)
      expect(fromDay).toBeGreaterThanOrEqual(rules.fromDay)
      const { from, to } = "in" in comes ? comes.after : comes
      expect(from).toBeLessThan(to)
      if ("in" in comes) return
      expect(from).toBeGreaterThan(CONFIG.newDay)
      expect(to).toBeLessThanOrEqual(DAY + CONFIG.newDay)
    },
  )

  it.each(ids)("begins with %s on a day for which it is asked", (id) => {
    const day = rules.fromDay + 1
    const night = at(fridayNight(world), day * DAY + CONFIG.newDay + 1)
    const asked = withAsked(night, id, day, CONFIG)
    expect(asked.troubles.day).toBe(day)
    expect(stateOf(asked, world)).toBe(asked)
    // Nothing else is drawn for that day.
    const { troubles } = tick(world, asked, {})
    expect(troubles).toEqual(asked.troubles)
    const begins = at(asked, dueIn(asked, id)!)
    const before = { ...begins, step: begins.step - 1 }
    expect(stepTrouble(world, before, CONFIG)).toBe(before)
    expect(stepTrouble(world, begins, CONFIG)).not.toBe(begins)
  })

  it("can't be asked for anything on the first days", () => {
    const night = fridayNight(world)
    expect(() => withAsked(night, "rain", 1, CONFIG)).toThrow("day")
  })
})
