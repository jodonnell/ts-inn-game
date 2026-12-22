import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isAsleep, isInBed } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { minutesAt, playStepAt, stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { NO_INPUT, type Inputs, type PlayerInput } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { roomAt } from "@/src/sim/world"
import { dryInn as world } from "../dryInn"

const HOUR = 60
const DAY = 24 * HOUR
const [ROOM, OTHER, FREE] = ["room-3", "room-1", "room-5"]
const { hallwayEntrance: OUTSIDE, interiorEntrance: INSIDE } =
  world.guestRooms[ROOM]

const newGame = (seed: number): GameState => ({
  ...createGame(world, { seed, players: ["ann", "bob"] }),
  // It would keep them from walking.
  report: null,
})
const game = newGame(1)

const DOORS: Config = { ...CONFIG, noise: { door: 100, runStep: 0 } }
const PRESS: PlayerInput = {
  ...NO_INPUT,
  interactPressed: true,
  interactHeld: true,
}

const minutesOf = (state: GameState) => minutesAt(playStepAt(state), CONFIG)
/** The state as it would be at so many minutes since the first midnight. */
const at = (state: GameState, minutes: number): GameState => ({
  ...state,
  step: state.playFrom! + stepsIn(minutes - CONFIG.startMinute, CONFIG),
})
const run = (
  state: GameState,
  steps: number,
  inputs: Inputs = {},
  config: Config = CONFIG,
) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(world, now, inputs, config)
  return now
}
/** A little after some time, having been there a little before it. */
const past = (state: GameState, minutes: number) =>
  run(at(state, minutes - 1), stepsIn(2, CONFIG))
const guestOf = ({ guests }: GameState, room: string) =>
  guests.find((guest) => guest.room === room)!
const sleepersOf = ({ guests }: GameState) => guests.filter(isAsleep)

/** The game with the walk-in just settled in their room. */
const settledAt = (minutes: number): GameState => {
  const guests = game.guests.map((guest): Guest => {
    const { guestDestination: place } = world.guestRooms[FREE]
    return guest.wasHere
      ? guest
      : { ...guest, plan: "stay", room: FREE, place, waited: 0 }
  })
  return at({ ...game, guests }, minutes)
}
const inBed = (start: GameState, room: string) => {
  let state = start
  for (let i = 0; i < 400 && !isInBed(guestOf(state, room)); i += 1)
    state = tick(world, state, {})
  return state
}

describe("guests who are asleep as a game starts", () => {
  it("wake that morning, each at a time of their own", () => {
    const { wake } = CONFIG.sleep
    expect(wake).toEqual({ from: 6 * HOUR, to: 11 * HOUR })
    const times = Array.from({ length: 100 }, (_, seed) =>
      sleepersOf(newGame(seed)).map(({ night }) => night.until),
    )
    for (const each of times) expect(new Set(each).size).toBeGreaterThan(1)
    const all = times.flat()
    expect(Math.min(...all)).toBeGreaterThanOrEqual(wake.from)
    expect(Math.max(...all)).toBeLessThanOrEqual(wake.to)
    // All over the morning, about as many in each hour
    for (let from = wake.from; from < wake.to; from += HOUR) {
      const share =
        all.filter((time) => time >= from && time < from + HOUR).length /
        all.length
      expect(share).toBeGreaterThan(0.1)
      expect(share).toBeLessThan(0.3)
    }
    expect(newGame(7)).toEqual(newGame(7))
  })

  it("sleep until then, and read in bed from then on, with no shout", () => {
    for (const { id, night, place } of sleepersOf(game)) {
      const find = ({ guests }: GameState) => guests.find((g) => g.id === id)!
      let state = at(game, night.until - 1)
      while (minutesOf(state) < night.until) {
        expect(find(state).doing).toBe("sleeping")
        state = tick(world, state, {})
      }
      expect(find(state)).toMatchObject({ doing: "reading", place })
      const later = find(run(state, 100))
      expect(later.doing).toBe("reading")
      expect(later.says).toBeUndefined()
      expect(later.woken).toBeUndefined()
      expect(happinessOf(later)).toBe(CONFIG.stars.ready)
    }
  })

  it("go by the clock, which stands still during the opening scene", () => {
    const players = ["ann", "bob"]
    const scene = createGame(world, { seed: 1, players, scene: true })
    let state = scene
    for (let next = scene; next.playFrom === null;) {
      state = next
      next = tick(world, next, {})
    }
    expect(state.step).toBeGreaterThan(100)
    expect(state.guests).toEqual(scene.guests)
    expect(state.random).toBe(scene.random)
    // So however long it took, they wake at their time.
    const { until } = guestOf(game, ROOM).night
    const late = { ...game, playFrom: state.step + 1 }
    const before = run(at(late, until - 1), 1)
    expect(guestOf(before, ROOM).doing).toBe("sleeping")
    expect(guestOf(past(late, until), ROOM).doing).toBe("reading")
  })
})

/** The same, with guests who don't get up all day: see upAndAbout.test.ts and outings.test.ts. */
const staysInBed = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(({ outing: _, ...guest }) => {
    void _
    return { ...guest, busyUntil: guest.night.from + DAY }
  }),
})

describe("a guest who is awake in bed", () => {
  const awake = past(game, guestOf(game, ROOM).night.until)

  it("goes to sleep that night, and wakes the next morning, each day anew", () => {
    const { wake, bed } = CONFIG.sleep
    // For longer than this
    const guests = awake.guests.map((guest) => ({ ...guest, checksOut: 9 }))
    let state = staysInBed({ ...awake, guests })
    const nights: Guest["night"][] = []
    for (let day = 0; day < 5; day += 1) {
      const { night, doing } = guestOf(state, ROOM)
      expect(doing).toBe("reading")
      expect(night.from).toBeGreaterThanOrEqual(day * DAY + bed.from)
      expect(night.from).toBeLessThanOrEqual(day * DAY + bed.to)
      expect(night.until).toBeGreaterThanOrEqual((day + 1) * DAY + wake.from)
      expect(night.until).toBeLessThanOrEqual((day + 1) * DAY + wake.to)
      expect(guestOf(run(at(state, night.from - 1), 1), ROOM)).toEqual(
        guestOf(state, ROOM),
      )
      state = past(state, night.from)
      expect(guestOf(state, ROOM).doing).toBe("sleeping")
      state = staysInBed(past(state, night.until))
      nights.push(night)
    }
    for (const time of ["from", "until"] as const)
      expect(new Set(nights.map((night) => night[time] % DAY)).size).toBe(5)
  })

  it("isn't woken by noise, but disturbed once, and shouts at who comes in", () => {
    const outside = {
      ...awake,
      players: [
        { id: "ann", place: OUTSIDE },
        { id: "bob", place: world.guestRooms[OTHER].hallwayEntrance },
      ],
    }
    const opened = run(outside, 1, { ann: PRESS }, DOORS)
    expect(opened.doors).not.toEqual(outside.doors)
    expect(guestOf(opened, ROOM)).toEqual(guestOf(outside, ROOM))
    const moveY = Math.sign(INSIDE.y - OUTSIDE.y) as -1 | 1
    const walk: Inputs = { ann: { ...NO_INPUT, moveY } }
    const inside = run(opened, CONFIG.stepsPerSecond, walk, DOORS)
    expect(roomAt(world, inside.players[0].place)).toBe(ROOM)
    const { disturbed, ready } = CONFIG.stars
    const guest = guestOf(inside, ROOM)
    expect(guest).toMatchObject({ doing: { then: "reading" }, disturbed: true })
    expect(guest.says).toBeDefined()
    expect(guest.woken).toBeUndefined()
    expect(happinessOf(guest)).toBe(ready + disturbed)
    // Nobody else is, and it counts once.
    expect(guestOf(inside, OTHER).disturbed).toBeUndefined()
    const back: Inputs = { ann: { ...NO_INPUT, moveY: -moveY as -1 | 1 } }
    const again = run(run(inside, 40, back, DOORS), 40, walk, DOORS)
    expect(happinessOf(guestOf(again, ROOM))).toBe(ready + disturbed)
  })

  it("can't be talked to", () => {
    const { place } = guestOf(awake, ROOM)
    const ann = { id: "ann", place }
    const state = { ...awake, players: [ann] }
    expect(interactionsOf(world, state, ann, CONFIG).tap?.kind).not.toBe("talk")
  })

  it("sees a bag of rubbish that is put down in their room", () => {
    const { x, y } = world.guestRooms[ROOM].guestDestination
    const bags = { "bag-a": { kind: "floor", x, y } } as const
    expect(
      guestOf(run({ ...awake, bags }, CONFIG.minds.steps), ROOM).sawLitter,
    ).toBe(true)
  })

  it("makes a state that others take, and that is saved as it is", () => {
    expect(stateOf(awake, world)).toBe(awake)
    const read = readSave(writeSave(awake), { world })
    if (!read.ok) throw new Error("It can't be read")
    expect(read.state).toEqual(awake)
    // So the rest of it is the same as well.
    const { from } = guestOf(awake, ROOM).night
    expect(past(read.state, from)).toEqual(past(awake, from))
  })
})

describe("the walk-in", () => {
  it("sleeps late after their night in the storm, that first day only", () => {
    const start = inBed(settledAt(CONFIG.startMinute + 20), FREE)
    expect(guestOf(start, FREE).doing).toBe("sleeping")
    expect(guestOf(past(start, 11 * HOUR - 2), FREE).doing).toBe("sleeping")
    const awake = past(past(start, 11 * HOUR - 2), 12 * HOUR)
    expect(guestOf(awake, FREE).doing).toBe("reading")
    const { until } = guestOf(awake, FREE).night
    expect(until % DAY).toBeLessThanOrEqual(CONFIG.sleep.wake.to)
  })

  it("gets into bed to read if they settle in by day, and sleeps at night", () => {
    const start = inBed(settledAt(14 * HOUR), FREE)
    const guest = guestOf(start, FREE)
    expect(guest.doing).toBe("reading")
    expect(guestOf(past(start, guest.night.from), FREE).doing).toBe("sleeping")
  })
})

describe("someone woken by noise", () => {
  /** Woken by Ann at the door so many minutes before they'd get up. */
  const wokenBefore = (minutes: number) => {
    const { until } = guestOf(game, ROOM).night
    const start = {
      ...at(game, until - minutes),
      players: [
        { id: "ann", place: OUTSIDE },
        { id: "bob", place: world.desk },
      ],
    }
    return run(start, 1, { ann: PRESS }, DOORS)
  }
  const BACK = stepsIn(CONFIG.backToSleepMinutes, CONFIG)

  it("sleeps again if it isn't their time to wake yet", () => {
    const woken = wokenBefore(3 * CONFIG.backToSleepMinutes)
    expect(guestOf(woken, ROOM)).toMatchObject({ doing: { upset: 0 } })
    expect(guestOf(run(woken, BACK), ROOM).doing).toBe("sleeping")
  })

  it("calms down and reads if it is, and says no more", () => {
    const woken = wokenBefore(CONFIG.backToSleepMinutes / 2)
    expect(guestOf(run(woken, BACK - 1), ROOM).doing).toEqual({
      upset: BACK - 1,
    })
    const calm = guestOf(run(woken, BACK), ROOM)
    expect(calm).toMatchObject({ doing: "reading", woken: 1 })
    expect(calm.says).toBeUndefined()
  })
})

it("has the report come as ever while guests are awake", () => {
  const morning = past(settledAt(12 * HOUR), 12 * HOUR + 5)
  const bed = inBed(morning, FREE)
  expect(sleepersOf(bed)).toEqual([])
  const quiet = run({ ...bed, mud: [], report: 0 }, CONFIG.reportSteps)
  expect(quiet.report).toMatchObject({ stay: { stars: CONFIG.stars.ready } })
})
