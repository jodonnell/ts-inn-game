import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { minutesAt, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cutStrikes } from "@/src/sim/lightning"
import { isLoose } from "@/src/sim/mice"
import { withTroubleSoon } from "@/src/sim/onDemand"
import { isPowerOut } from "@/src/sim/power"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { stormStrengthAt } from "@/src/sim/storm"
import { tick } from "@/src/sim/tick"
import { stepTroubles } from "@/src/sim/troubles"
import { weatherIn } from "@/src/sim/weather"
import { roomAt } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { HOLD, PRESS } from "./states"

const { troubles: rules } = CONFIG
const { rain } = rules
/** From its first later day on, so many. */
const DAYS = Array.from({ length: 60 }, (_, i) => rules.fromDay + i)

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
  states.flatMap(({ troubles }) => troubles.rain ?? [])

describe("what goes wrong on later days", () => {
  it("is nothing on the first days, whose own story that is", () => {
    for (let day = 0; day < rules.fromDay; day += 1) {
      const [{ troubles }] = drawnOn(1, [day])
      expect(troubles.rain).toBeUndefined()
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

  it("has rain on some days and none on others, about as often as it says", () => {
    const seeds = [1, 2, 3, 4, 5, 6]
    const count = seeds.flatMap((seed) => rainOn(drawnOn(seed))).length
    const share = (100 * count) / (seeds.length * DAYS.length)
    expect(share).toBeGreaterThan(rain.percent * 0.7)
    expect(share).toBeLessThan(rain.percent * 1.3)
  })

  it("has it rain by day, for as long as it says", () => {
    const wet = drawnOn(1).filter(({ troubles }) => troubles.rain)
    expect(wet.length).toBeGreaterThan(5)
    for (const { troubles } of wet) {
      const { from, until } = troubles.rain!
      const begins = from - troubles.day * DAY
      expect(begins).toBeGreaterThanOrEqual(rain.begins.from)
      expect(begins).toBeLessThan(rain.begins.to)
      expect(until - from).toBeGreaterThanOrEqual(rain.lasts.from)
      expect(until - from).toBeLessThan(rain.lasts.to)
      expect(until).toBeLessThan((troubles.day + 1) * DAY)
    }
  })

  it("is kept by a save, and must be of its day", () => {
    const wet = drawnOn(1).find(({ troubles }) => troubles.rain)!
    const night = fridayNight(world)
    const of = (troubles: Partial<GameState["troubles"]>) => {
      const { random } = wet.troubles
      const later = at(night, DAY + 12 * HOUR)
      return { ...later, troubles: { random, day: 1, ...troubles } }
    }
    const fine = of({ rain: { from: DAY + 600, until: DAY + 900 } })
    expect(stateOf(fine, world)).toBe(fine)
    const read = readSave(writeSave(fine), { world })
    expect(read).toMatchObject({ ok: true, state: { troubles: fine.troubles } })
    for (const wrong of [
      of({ day: 2 }),
      of({ rain: { from: DAY + 900, until: DAY + 600 } }),
      of({ rain: { from: 600, until: 900 } }),
      of({ rain: { from: 3 * DAY, until: 3 * DAY + 60 } }),
    ])
      expect(stateOf(wrong, world)).toBeNull()
  })
})

describe("the weather of later days", () => {
  const wet = drawnOn(1).find(({ troubles }) => troubles.rain)!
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
    const dry = drawnOn(1).find(({ troubles }) => !troubles.rain)!
    const now = dry.step - dry.playFrom!
    expect(minutesAt(now, CONFIG)).toBeGreaterThan(CONFIG.storm.over)
    for (let hour = 0; hour < 24; hour += 1)
      expect(weatherIn(dry, CONFIG)(now + stepsIn(hour * 60, CONFIG))).toBe(0)
  })
})

describe("the power on a later day", () => {
  const { powerCut } = CONFIG.troubles
  const cuts = drawnOn(1, DAYS.concat(DAYS.map((day) => day + DAYS.length)))
    .map(({ troubles }) => troubles)
    .filter(({ cutAt }) => cutAt !== undefined)

  it("is to fail on some of the days on which it rains, well within the rain", () => {
    const rains = rainOn(drawnOn(1)).length
    expect(cuts.length).toBeGreaterThan(3)
    expect(cuts.length).toBeLessThan(2 * rains)
    for (const { rain, cutAt } of cuts) {
      const after = cutAt! - rain!.from
      expect(after).toBeGreaterThanOrEqual(powerCut.after.from)
      expect(after).toBeLessThan(powerCut.after.to)
      expect(cutAt).toBeLessThan(rain!.until - CONFIG.troubles.rain.fades)
    }
  })

  const day = 2
  const noon = day * DAY + 12 * HOUR
  const troubles = {
    ...{ random: 1, day, cutAt: noon },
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

  it("must be to fail on a day on which it rains, while it does", () => {
    const now = before()
    expect(stateOf(now, world)).toBe(now)
    const { rain: _, ...dry } = troubles
    void _
    for (const wrong of [
      dry,
      { ...troubles, cutAt: troubles.rain.from - 1 },
      { ...troubles, cutAt: troubles.rain.until },
    ])
      expect(stateOf({ ...now, troubles: wrong }, world)).toBeNull()
  })
})

describe("a mouse on a later day", () => {
  const { mouse: rules } = CONFIG.troubles
  const day = 2
  const mouseAt = day * DAY + 12 * HOUR
  const [HOME] = Object.keys(fridayNight(world).mice)
  const LOBBY = roomAt(world, world.desk)
  const before = (mice: GameState["mice"] = { [HOME]: "gone" }): GameState => {
    const night = at(fridayNight(world), mouseAt - 1)
    const troubles = { random: 1, day, mouseAt }
    return { ...night, guests: [], keys: allOnRack(night), mice, troubles }
  }

  it("comes on some days without rain, about as often as it says, and by day", () => {
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => drawnOn(seed))
    const all = days.filter(({ troubles }) => troubles.mouseAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { troubles } of all) {
      expect(troubles.rain).toBeUndefined()
      const comes = troubles.mouseAt! - troubles.day * DAY
      expect(comes).toBeGreaterThanOrEqual(rules.comes.from)
      expect(comes).toBeLessThan(rules.comes.to)
    }
    const calm = days.filter(
      ({ troubles }) => !troubles.rain && troubles.mouseAt === undefined,
    )
    expect(calm.length).toBeGreaterThan(days.length / 4)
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
    const { mouseAt: _, ...none } = start.troubles
    void _
    const quiet = played({ ...start, troubles: none }, 3)
    expect(quiet.at(-1)!.mice[HOME]).toBe("gone")
  })

  it("must be to come on the day it is drawn for, and never with rain", () => {
    const state = before()
    expect(stateOf(state, world)).toBe(state)
    const rain = { from: mouseAt - 60, until: mouseAt + 60 }
    for (const wrong of [{ mouseAt: mouseAt + DAY }, { rain }]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })
})

describe("a bat on a later evening", () => {
  const { bat: rules } = CONFIG.troubles
  const day = 2
  const batAt = day * DAY + 19 * HOUR
  /** Everybody lies in bed, for longer than usual, a minute before it comes. */
  const before = (minutes = batAt - 1): GameState => {
    const night = at(fridayNight(world), minutes)
    const guests = night.guests.map((guest) => ({
      ...guest,
      ...{ checksOut: 9, alarm: 9 * DAY },
      tired: { ...guest.tired, at: Math.floor(minutes) },
    }))
    return { ...night, guests, troubles: { random: 1, day, batAt } }
  }

  const emptied = (state: GameState): GameState => ({
    ...{ ...state, guests: [], keys: allOnRack(state) },
  })

  it("comes on some days without rain or a mouse, about as often as it says", () => {
    const days = [1, 2, 3, 4, 5, 6].flatMap((seed) => drawnOn(seed))
    const all = days.filter(({ troubles }) => troubles.batAt !== undefined)
    const share = (100 * all.length) / days.length
    expect(share).toBeGreaterThan(rules.percent * 0.6)
    expect(share).toBeLessThan(rules.percent * 1.4)
    for (const { troubles } of all) {
      expect(troubles.rain).toBeUndefined()
      expect(troubles.mouseAt).toBeUndefined()
      const comes = troubles.batAt! - troubles.day * DAY
      expect(comes).toBeGreaterThanOrEqual(rules.comes.from)
      expect(comes).toBeLessThan(rules.comes.to)
    }
    const calm = days.filter(
      ({ troubles: { rain, mouseAt, batAt } }) =>
        !rain && mouseAt === undefined && batAt === undefined,
    )
    expect(calm.length).toBeGreaterThan(days.length / 5)
  })

  it("comes once, into a room with a guest in it", () => {
    const states = played(before(), 4)
    const came = states.findIndex(({ bat }) => bat)
    const { bat, troubles, guests } = states[came]
    expect(minutesOf(states[came])).toBeGreaterThanOrEqual(batAt)
    expect(minutesOf(states[came - 1])).toBeLessThan(batAt)
    expect(troubles.batAt).toBeUndefined()
    const room = roomAt(world, bat!.flies.place)
    expect(guests.map((guest) => guest.room)).toContain(room)
    expect(stateOf(states[came], world)).toBe(states[came])
  })

  it("waits for somebody to be in, but not for ever", () => {
    const nobody = emptied(before())
    const states = played(nobody, 4)
    expect(states.some(({ bat }) => bat)).toBe(false)
    expect(states.at(-1)!.troubles.batAt).toBe(batAt)
    const late = at(nobody, batAt + rules.waits)
    const given = played(late, 1).at(-1)!
    expect(given.bat).toBeNull()
    expect(given.troubles.batAt).toBeUndefined()
  })

  it("must be to come on the day it is drawn for, and with nothing else", () => {
    const state = emptied(before())
    expect(stateOf(state, world)).toBe(state)
    const rain = { from: batAt - 60, until: batAt + 60 }
    for (const wrong of [
      { batAt: batAt + DAY },
      { rain },
      { mouseAt: batAt },
    ]) {
      const troubles = { ...state.troubles, ...wrong }
      expect(stateOf({ ...state, troubles }, world)).toBeNull()
    }
  })

  it("comes within a minute if it is asked for, in a new game too", () => {
    const game = createGame(world, { seed: 1, players: ["ann"] })
    for (const state of [game, fridayNight(world)]) {
      const soon = withTroubleSoon(state, "bat", CONFIG)
      const { troubles: _, ...others } = state
      void _
      expect(soon).toMatchObject(others)
      expect(stateOf(soon, world)).toBe(soon)
      expect(played(soon, 10).some(({ bat }) => bat)).toBe(true)
    }
  })
})
