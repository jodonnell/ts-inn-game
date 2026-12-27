import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isRising, isUpset } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { cravingAt, NO_COFFEE } from "@/src/sim/coffee"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bedtimeOf, tirednessAt } from "@/src/sim/meters"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import {
  cupsIn,
  dyingForOne,
  isMade,
  MACHINE,
  wanting,
  withCoffee,
  withCups,
} from "./coffeeTime"
import { at, DAY, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"
import { busyMorning } from "./busyMorning"

/*
 * Guests who fetch a cup of coffee from the lobby's machine: see coffee.ts.
 */

const { coffee, tiredness } = CONFIG
const { beside } = world.coffee!
const machine = world.rooms.lobby.fixtures.find(({ id }) => id === MACHINE)!

const plansOf = (states: readonly GameState[], room = ROOM) =>
  states
    .map((state) => guestIn(state, room).plan)
    .filter((plan, i, all) => plan !== all[i - 1])
const planIs = (plan: Guest["plan"]) => (state: GameState) =>
  guestIn(state).plan === plan
const hasCup = (state: GameState) => guestIn(state).cup !== undefined
/** From before they go down until they are back in their room. */
const tripFrom = (start: GameState, config = NEVER) => {
  const down = untilSo(start, planIs("goUp"), config)
  return [...down, ...untilSo(down.at(-1)!, planIs("stay"), config).slice(1)]
}
const linesOf = (states: readonly GameState[]) =>
  states
    .map((state) => guestIn(state).says)
    .filter((says, i, all) => says && says.since !== all[i - 1]?.since)
    .map((says) => says!.line)
const WAY = ["stay", "getCoffee", "atMachine", "goSit", "sit", "goUp", "stay"]

describe("a guest who wants a coffee", () => {
  const start = wanting()
  const trip = tripFrom(start)

  it("gets a cup from the machine, drinks it in a seat and goes back up", () => {
    expect(plansOf(trip)).toEqual(WAY)
    const there = trip.filter(planIs("atMachine"))
    for (const state of there) expect(guestIn(state).place).toEqual(beside)
    const took = minutesOf(there.at(-1)!) - minutesOf(there[0])
    expect(took).toBeGreaterThan(coffee.pours - 2)
    expect(took).toBeLessThan(coffee.pours + 1)
    const sat = trip.filter(planIs("sit"))
    expect(hasCup(sat[0])).toBe(true)
    const minutes = minutesOf(sat.at(-1)!) - minutesOf(sat[0])
    expect(minutes).toBeGreaterThanOrEqual(coffee.lasts.from - 2)
    expect(minutes).toBeLessThanOrEqual(coffee.lasts.to + 4)
  })

  it("has the cup from the machine until they get up, and there is as much in it", () => {
    for (const state of trip) {
      const { plan } = guestIn(state)
      if (plan === "goSit") expect(hasCup(state)).toBe(true)
      if (["stay", "getCoffee", "goUp"].includes(plan))
        expect(hasCup(state)).toBe(false)
    }
    // One less from when they begin to fill it
    for (const state of trip) {
      const isServed = guestIn(state).craving!.level < coffee.fetchFrom
      expect(cupsIn(state)).toBe(coffee.holds - (isServed ? 1 : 0))
    }
  })

  it("goes on foot, through nothing", () => {
    for (const state of trip.filter((each) =>
      ["getCoffee", "atMachine", "goSit"].includes(guestIn(each).plan),
    )) {
      const { place } = guestIn(state)
      expect(isStuckIn(world, state.doors, place, CONFIG)).toBe(false)
    }
  })

  it("wants none after it for hours, and then more and more", () => {
    const got = trip.find(hasCup)!
    const now = Math.floor(minutesOf(got))
    const levels = [0, 2, 4, 8, 24].map((hours) =>
      cravingAt(guestIn(got), now + hours * HOUR, CONFIG),
    )
    expect(levels[0]).toBe(0)
    expect(levels.toSorted((a, b) => a - b)).toEqual(levels)
    expect(levels[2]).toBeLessThan(coffee.fetchFrom)
    expect(levels[4]).toBeGreaterThan(coffee.fetchFrom)
  })

  it("is neither more nor less happy for it", () => {
    expect(happinessOf(guestIn(trip.at(-1)!))).toBe(happinessOf(guestIn(start)))
  })

  it("can be saved at any moment, and be sent to a friend", () => {
    for (const plan of ["getCoffee", "atMachine", "goSit", "sit"] as const) {
      const all = trip.filter(planIs(plan))
      for (const state of [all[0], all[all.length >> 1], all.at(-1)!]) {
        expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
        const read = readSave(writeSave(state))
        expect(read).toEqual({ ok: true, state })
        expect(tick(world, read.ok ? read.state : state, {}, NEVER)).toEqual(
          tick(world, state, {}, NEVER),
        )
      }
    }
  })

  it("leaves their work at the desk for it, but not what they read first", () => {
    const works = untilSo(
      morning(),
      (state) => guestIn(state).doing === "working",
      NEVER,
    ).at(-1)!
    const now = Math.floor(minutesOf(works))
    const guests = works.guests.map((guest) => ({
      ...{ ...guest, ...dyingForOne(now) },
    }))
    const next = tick(world, { ...works, guests }, {}, NEVER)
    expect(isRising(guestIn(next).doing)).toBe(true)
    expect(guestIn(next).seat).toBeDefined()
    const busyUntil = 10 * HOUR + 30
    const reads = wanting(true, { change: { busyUntil } })
    const goes = untilSo(reads, planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(busyUntil)
  })
})

describe("nobody goes for a coffee", () => {
  const expectNone = (start: GameState, minutes = 2 * HOUR) => {
    const states = untilSo(
      start,
      (state) => minutesOf(state) >= minutesOf(start) + minutes,
      NEVER,
    )
    expect(plansOf(states)).not.toContain("getCoffee")
    return states
  }
  it("who drinks none, or has just had one", () => {
    expectNone(wanting(true, { change: { craving: undefined } }))
    const craving = { level: 0, at: 10 * HOUR, rises: coffee.rises.from }
    expectNone(wanting(true, { change: { craving } }))
  })
  it("late in the day", () => {
    expectNone(wanting(true, { minutes: coffee.until }))
  })
  it("before players have had the time to fill it, on the first day", () => {
    // All that there is to do as the game starts is done by then.
    expect(coffee.firstFrom).toBe(10 * HOUR)
    const early = coffee.firstFrom - HOUR
    const first = wanting(false, { minutes: early })
    const goes = untilSo(first, planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(coffee.firstFrom)
    const next = wanting(true, { minutes: DAY + early, change: { decided: 1 } })
    const later = untilSo(next, planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(later)).toBeLessThan(DAY + coffee.firstFrom)
  })
  it("before players have had the time to make it, on any other day", () => {
    const minutes = DAY + CONFIG.bedtime.wakeAt
    const up = { minutes, change: { decided: 1 } }
    const goes = untilSo(wanting(true, up), planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(DAY + coffee.from)
    // Long enough to get there from bed, and make it
    const { x, y } = world.rooms["manager-room"]
    const far = Math.hypot(beside.x - x, beside.y - y) / CONFIG.playerSpeed
    const steps = stepsIn(coffee.from - CONFIG.bedtime.wakeAt, CONFIG)
    expect(steps).toBeGreaterThan(2 * far + machine.workSteps)
  })
  it("with a towel to come", () => {
    const start = wanting(true, { change: { calledAt: 10 * HOUR } })
    const wants = { what: "towel", since: start.step } as const
    const guests = start.guests.map((guest) => ({ ...guest, wants }))
    expectNone({ ...start, guests })
  })
  it("who has to go out soon, and is not late for it", () => {
    const outing = { at: 10 * HOUR + 40, lasts: 2 * HOUR }
    const states = expectNone(wanting(true, { change: { outing } }))
    const gone = states.find(planIs("goOut"))!
    expect(minutesOf(gone) - outing.at).toBeLessThan(5)
  })
})

describe("who has a hangover", () => {
  const change = { purpose: "party", hungover: true } as const
  const start = wanting(true, { change })
  const isIll = (state: GameState) => guestIn(state).hungover === true

  it("comes down for a coffee, slowly, and goes back up once it is empty", () => {
    const trip = tripFrom(start)
    expect(trip.every(isIll)).toBe(true)
    expect(plansOf(trip)).toEqual(WAY)
    const walks = trip.filter(planIs("getCoffee"))
    const steps = walks.slice(1).map((state, i) => {
      const [from, to] = [guestIn(walks[i]).place, guestIn(state).place]
      return Math.hypot(to.x - from.x, to.y - from.y)
    })
    expect(Math.max(...steps)).toBeLessThanOrEqual(CONFIG.hangover.speed + 1)
    // They have all the time to drink that others have.
    const sat = trip.filter(planIs("sit"))
    expect(sat.every(hasCup)).toBe(true)
    const minutes = minutesOf(sat.at(-1)!) - minutesOf(sat[0])
    expect(minutes).toBeGreaterThanOrEqual(coffee.lasts.from - 2)
    for (const state of trip.filter((_, i) => i % 5 === 0))
      expect(stateOf(JSON.parse(JSON.stringify(state)), world)).not.toBeNull()
  })

  it("has as long to drink it, however slowly they walk to their seat", () => {
    // In a far corner, and for as short as can be
    const [seat] = world.seats.toSorted(
      (one, other) =>
        Math.hypot(other.beside.x - beside.x, other.beside.y - beside.y) -
        Math.hypot(one.beside.x - beside.x, one.beside.y - beside.y),
    )
    const brief: Config = {
      ...NEVER,
      coffee: { ...coffee, lasts: { from: 15, to: 16 } },
      hangover: { ...CONFIG.hangover, speed: 60 },
    }
    const inn = { ...world, seats: [seat] }
    const isDone = planIs("goUp")
    const trip = untilSo(start, isDone, ...([brief, 8 * HOUR, inn] as const))
    const sat = trip.filter(planIs("sit"))
    expect(sat.every(hasCup)).toBe(true)
    expect(minutesOf(sat.at(-1)!) - minutesOf(sat[0])).toBeGreaterThan(13)
  })

  it("doesn't stay sitting if they were held up until it was empty", () => {
    const goes = untilSo(start, planIs("goSit"), NEVER).at(-1)!
    const guests = goes.guests.map(({ cup: _, ...guest }) => {
      void _
      return guest
    })
    const trip = untilSo({ ...goes, guests }, planIs("goUp"), NEVER)
    const sat = trip.filter(planIs("sit"))
    expect(minutesOf(sat.at(-1)!) - minutesOf(sat[0])).toBeLessThan(2)
  })

  it("goes straight back up if there is none", () => {
    const trip = tripFrom(wanting(false, { change }))
    expect(plansOf(trip)).toEqual([
      ...["stay", "getCoffee", "atMachine", "goUp", "stay"],
    ])
    expect(guestIn(trip.at(-1)!).noCoffee).toBe(true)
    for (const state of trip) expect(stateOf(state, world)).toBe(state)
  })

  it("never comes down only to sit", () => {
    const now = 10 * HOUR
    const craving = { level: 0, at: now, rises: coffee.rises.from }
    const states = untilSo(
      wanting(true, { change: { ...change, craving } }),
      (state) => minutesOf(state) >= now + 3 * HOUR,
    )
    expect(plansOf(states)).toEqual(["stay"])
  })

  it("never sits down without, if another is at the machine as they get up", () => {
    // Somebody else gets there while they are upset, halfway up.
    const up = untilSo(start, (s) => guestIn(s).seat !== undefined, NEVER)
    const near = up.at(-1)!
    const other: Guest = {
      ...guestIn(wanting(true, { rooms: ["room-1"] }), "room-1"),
      ...{ plan: "atMachine", place: beside, doing: undefined },
      seat: world.seats.find(({ id }) => id !== guestIn(near).seat)!.id,
      busyUntil: 10 * HOUR + 40,
    }
    const both = { ...near, guests: [...near.guests, other] }
    const later = untilSo(both, (s) => minutesOf(s) > 10 * HOUR + 30, NEVER)
    expect(plansOf(later)).toEqual(["stay"])
  })
})

it("has one before they go out, if there is time, and goes no later for it", () => {
  const outing = { at: 12 * HOUR + 30, lasts: 2 * HOUR }
  const start = wanting(true, { change: { outing } })
  const states = untilSo(start, planIs("goOut"), NEVER)
  expect(plansOf(states)).toContain("atMachine")
  expect(minutesOf(states.at(-1)!) - outing.at).toBeLessThan(5)
})

it("leaves what is left of one that they have no time to finish", () => {
  // The first outings that leave them the time to go for one at all
  const times = Array.from({ length: 12 }, (_, i) => 11 * HOUR + 10 * i)
  const isUnfinished = (states: readonly GameState[]) =>
    hasCup(states.findLast(planIs("sit"))!)
  const trips = times.flatMap((at) => {
    const outing = { at, lasts: 2 * HOUR }
    const start = wanting(true, { change: { outing } })
    const goes = untilSo(
      start,
      (state) => ["getCoffee", "goOut"].includes(guestIn(state).plan),
      NEVER,
    ).at(-1)!
    return planIs("getCoffee")(goes) ? [tripFrom(goes)] : []
  })
  expect(trips.some(isUnfinished)).toBe(true)
  for (const state of trips.flat())
    if (planIs("goUp")(state)) expect(hasCup(state)).toBe(false)
})

describe("the machine", () => {
  /** With a player beside it who holds E, for so many steps. */
  const held = (start: GameState, steps: number) => {
    const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const hold = { ...NO_INPUT, interactHeld: true }
    let state: GameState = {
      ...{ ...start, guests: [] },
      players: [{ id: "ann", place: beside }],
    }
    for (let i = 0; i < steps; i += 1)
      state = tick(world, state, { ann: i === 0 ? press : hold }, UP_ALL_NIGHT)
    return state
  }

  it("is empty at first, and coffee is made by holding E", () => {
    expect(isMade(busyMorning(world, { seed: 1, players: ["ann"] }))).toBe(
      false,
    )
    const enough = machine.workSteps + CONFIG.tapSteps + 1
    expect(isMade(held(wanting(false), enough / 2))).toBe(false)
    expect(isMade(held(wanting(false), enough))).toBe(true)
  })

  it("has what nobody takes until the day is over, and is empty the next morning", () => {
    const start = { ...wanting(), guests: [] }
    const newDay = DAY + CONFIG.newDay
    const states = untilSo(start, (s) => minutesOf(s) > newDay + 5, NEVER, DAY)
    for (const state of states)
      expect(isMade(state)).toBe(minutesOf(state) < newDay)
    const { fixtures } = states.at(-1)!
    expect(fixtures[MACHINE]).toEqual({ done: false, work: 0 })
  })

  it("keeps the work of who makes coffee just as the day begins", () => {
    const start = {
      ...at(wanting(false), DAY + CONFIG.newDay - 1),
    }
    const steps = stepsIn(2, CONFIG)
    expect(steps).toBeLessThan(machine.workSteps)
    const { work } = held(start, steps + CONFIG.tapSteps).fixtures[MACHINE]
    expect(work).toBeGreaterThanOrEqual(steps - 1)
  })

  it("has so many cups for guests, and none for the next until more is made", () => {
    const rooms = ["room-1", "room-2"]
    const start = withCups(wanting(true, { rooms }), 1)
    const served = ({ guests }: GameState) =>
      guests.filter(({ craving }) => craving!.level === 0).length
    const isTold = ({ guests }: GameState) =>
      guests.some(({ noCoffee }) => noCoffee)
    const states = untilSo(start, isTold, NEVER)
    const last = states.at(-1)!
    expect(served(states.find((state) => !isMade(state))!)).toBe(1)
    expect(isMade(last)).toBe(false)
    // Who got the last one keeps it.
    expect(last.guests.filter(({ noCoffee }) => noCoffee)).toHaveLength(1)
    const more = untilSo(
      withCoffee(last),
      (state) => cupsIn(state) < coffee.holds,
      NEVER,
    )
    expect(cupsIn(more.at(-1)!)).toBe(coffee.holds - 1)
  })

  it("gives the last cup to a player or a guest who take it at once, and not to both", () => {
    const there = untilSo(wanting(), planIs("atMachine"), NEVER).at(-1)!
    const start: GameState = {
      ...withCups(there, 1),
      players: [
        { id: "ann", place: beside },
        { id: "bob", place: world.desk },
      ],
    }
    const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const next = tick(world, start, { ann: press }, NEVER)
    expect(Object.keys(next.cups)).toHaveLength(1)
    expect(isMade(next)).toBe(false)
    expect(hasCup(next)).toBe(false)
    expect(guestIn(next).noCoffee).toBe(true)
    // One who has it by then keeps it.
    const filling = tick(world, start, {}, NEVER)
    expect(hasCup(filling)).toBe(true)
    expect(cupsIn(filling)).toBe(0)
    const later = tick(world, filling, { ann: press }, NEVER)
    expect(hasCup(later)).toBe(true)
    expect(later.cups).toEqual({})
  })

  it("is for one at a time, and the next comes a little later", () => {
    const rooms = ["room-1", "room-2", "room-3", "room-4"]
    for (const seed of [1, 2, 3]) {
      const states = untilSo(
        wanting(true, { rooms, seed, minutes: 8 * HOUR }),
        (state) => state.guests.every(({ craving }) => craving!.level === 0),
        NEVER,
      )
      for (const { guests } of states) {
        const there = guests.filter(
          ({ plan }) => plan === "getCoffee" || plan === "atMachine",
        )
        expect(there.length).toBeLessThanOrEqual(1)
      }
      const last = states.at(-1)!
      expect(minutesOf(last)).toBeLessThan(coffee.firstFrom + 4 * HOUR)
    }
  })

  it("is no less for players with a guest at it", () => {
    const there = untilSo(wanting(true), planIs("atMachine"), NEVER).at(-1)!
    const empty = withCoffee(there, false)
    const state = {
      ...empty,
      players: empty.players.map((player) => ({ ...player, place: beside })),
    }
    for (const player of state.players) {
      const { hold } = interactionsOf(world, state, player, CONFIG)
      expect(hold?.id).toBe(MACHINE)
    }
  })

  it("gives them one if somebody makes coffee just then", () => {
    const near = untilSo(wanting(false), planIs("atMachine"), NEVER).at(-1)!
    // A player is done as they look, or right after.
    for (const left of [0, 1, 2]) {
      const work = machine.workSteps - 1 - left
      let now: GameState = {
        ...near,
        players: [
          { id: "ann", place: beside, workIn: 0 },
          { id: "bob", place: world.desk },
        ],
        fixtures: { ...near.fixtures, [MACHINE]: { done: false, work } },
      }
      const hold = { ...NO_INPUT, interactHeld: true }
      while (planIs("atMachine")(now))
        now = tick(world, now, { ann: hold }, NEVER)
      expect(isMade(now)).toBe(true)
      expect(hasCup(now)).toBe(true)
      expect(guestIn(now).noCoffee).toBe(left === 0 ? undefined : true)
    }
  })
})

describe("a guest who finds the machine empty", () => {
  const start = wanting(false)
  const trip = tripFrom(start)

  it("says so there, and sits down without", () => {
    expect(plansOf(trip)).toEqual(WAY)
    const [line, ...more] = linesOf(trip)
    expect(NO_COFFEE).toContain(line)
    expect(more).toEqual([])
    for (const state of trip) {
      const { says, plan } = guestIn(state)
      if (says) expect(plan).toBe("atMachine")
      expect(hasCup(state)).toBe(false)
    }
    expect(isMade(trip.at(-1)!)).toBe(false)
  })

  it("is a star less happy, for a reason of its own", () => {
    const [before, after] = [start, trip.at(-1)!].map((state) =>
      happinessOf(guestIn(state)),
    )
    expect(after - before).toBe(CONFIG.stars.noCoffee)
    expect(CONFIG.stars.noCoffee).toBe(-1)
    expect(stayOf(guestIn(trip.at(-1)!))?.reasons).toContain("noCoffee")
  })

  it("doesn't go straight back for another look", () => {
    const found = trip.find((state) => guestIn(state).noCoffee)!
    const now = Math.floor(minutesOf(found))
    const [then, soon] = [now, now + HOUR / 2].map((minutes) =>
      cravingAt(guestIn(found), minutes, CONFIG),
    )
    expect(Math.max(then, soon)).toBeLessThan(coffee.fetchFrom)
  })

  it("looks again later, and loses no more for it", () => {
    const back = trip.at(-1)!
    const states = untilSo(back, planIs("atMachine"), NEVER)
    const first = trip.find(planIs("atMachine"))!
    const waited = minutesOf(states.at(-1)!) - minutesOf(first)
    expect(waited).toBeGreaterThan(HOUR / 2)
    expect(waited).toBeLessThan(5 * HOUR)
    const again = tripFrom(states.at(-1)!)
    expect(happinessOf(guestIn(again.at(-1)!))).toBe(happinessOf(guestIn(back)))
    // Or finds it filled by then.
    const filled = tripFrom(withCoffee(back))
    expect(filled.some(hasCup)).toBe(true)
    expect(guestIn(filled.at(-1)!).noCoffee).toBe(true)
  })
})

it("now and then says something nice of a cup, and never for long", () => {
  const seeds = Array.from({ length: 24 }, (_, seed) => seed)
  const pleased = seeds.filter((seed) => {
    const there = untilSo(wanting(true, { seed }), planIs("goSit"), NEVER)
    const lines = linesOf(there)
    expect(lines.length).toBeLessThanOrEqual(1)
    for (const line of lines) expect(NO_COFFEE).not.toContain(line)
    expect(guestIn(there.at(-1)!).says).toBeUndefined()
    return lines.length > 0
  })
  expect(pleased.length).toBeGreaterThan(2)
  expect(pleased.length).toBeLessThan(18)
})

describe("a cup", () => {
  /** How they are just before they get it, and just after, at that minute. */
  const around = (start: GameState) => {
    const [before, after] = untilSo(start, hasCup, NEVER).slice(-2)
    const now = Math.floor(minutesOf(after))
    return [before, after].map((state) => {
      const guest = guestIn(state)
      const tired = tirednessAt(guest, now, CONFIG)
      return { tired, bed: bedtimeOf(guest, CONFIG) }
    })
  }
  it("makes them a little less tired, and go to bed a little later", () => {
    const [was, is] = around(wanting())
    expect(was.tired - is.tired).toBeGreaterThan(0)
    expect(was.tired - is.tired).toBeLessThanOrEqual(coffee.wakes)
    expect(is.bed - was.bed).toBeGreaterThan(0)
    expect(is.bed - was.bed).toBeLessThanOrEqual(20)
  })
  it("does nothing for who is quite rested", () => {
    const { tired } = guestIn(wanting())
    const rested = { ...tired, level: tiredness.restedAt, at: 10 * HOUR }
    const [, is] = around(wanting(true, { change: { tired: rested } }))
    expect(is.tired).toBeGreaterThanOrEqual(tiredness.restedAt)
  })
})

it("is fetched on the way to their seat by who works in the lobby", () => {
  const shift = { from: 10 * HOUR, until: 17 * HOUR }
  const change = { purpose: "work", worksHere: true, shift } as const
  const down = untilSo(wanting(true, { change }), planIs("sit"), NEVER)
  expect(plansOf(down)).toEqual(WAY.slice(0, 5))
  // They work on after it.
  const sits = untilSo(down.at(-1)!, planIs("goUp"), NEVER)
  const lasts = (states: readonly GameState[]) =>
    minutesOf(states.at(-1)!) - minutesOf(states[0])
  expect(lasts(sits.filter(hasCup))).toBeLessThanOrEqual(coffee.lasts.to + 4)
  const { works } = CONFIG.worksHere
  expect(lasts(sits)).toBeGreaterThanOrEqual(works.from - 1)
})

describe("with a player in the way", () => {
  const { hallwayEntrance, interiorEntrance } = world.guestRooms[ROOM]
  const door = world.rooms[ROOM].doors.find(({ to }) => to.room === "hallway")!
  const inwards = Math.sign(interiorEntrance.y - hallwayEntrance.y) as -1 | 1

  it("goes on whoever stands there or says something kind", () => {
    const trip = tripFrom(wanting())
    for (const plan of ["getCoffee", "atMachine", "goSit", "sit"] as const) {
      const all = trip.filter(planIs(plan))
      const state = all[all.length >> 1]
      const { place } = guestIn(state)
      const players = state.players.map((player) => ({ ...player, place }))
      const press = { ...NO_INPUT, interactPressed: true }
      const inputs = { ann: press, bob: press }
      const rest = tripFrom(tick(world, { ...state, players }, inputs, NEVER))
      expect(plansOf(rest)).toEqual(WAY.slice(WAY.indexOf(plan)))
      for (const each of rest) expect(stateOf(each, world)).toBe(each)
    }
  })

  const isUp = ({ doing }: Guest) => isRising(doing) && doing.rises > 0
  const hasStood = ({ doing, seat }: Guest) =>
    seat !== undefined && doing === "toBed"
  /** Ann outside of their room, and Bob far away. */
  const outsideOf = (start: GameState): GameState => ({
    ...start,
    players: [
      { id: "ann", place: hallwayEntrance },
      { id: "bob", place: world.desk },
    ],
    doors: { ...start.doors, [door.id]: true },
  })
  /** Every state as ann goes through the door, in or out. */
  const walk = (from: GameState, moveY: -1 | 1) => {
    const states = [from]
    const isThere = ({ players }: GameState) =>
      (roomAt(world, players[0].place) === ROOM) === (moveY === inwards)
    while (!isThere(states.at(-1)!)) {
      const inputs = { ann: { ...NO_INPUT, moveY } }
      states.push(tick(world, states.at(-1)!, inputs, NEVER))
    }
    return states
  }
  /** The state as she has walked in on them just as this is so. */
  const walkedIn = (start: GameState, isSo: (guest: Guest) => boolean) => {
    const outside = outsideOf(start)
    const takes = walk(outside, inwards).length - 1
    const states = untilSo(outside, (state) => isSo(guestIn(state)), NEVER)
    return walk(states.at(-1 - takes)!, inwards).at(-1)!
  }

  it("keeps nobody else from the machine, as long as somebody is in their room", () => {
    const [mine, theirs] = [10 * HOUR + 10, 10 * HOUR + 20]
    const pair = wanting(true, { rooms: [ROOM, "room-1"] })
    const start = {
      ...pair,
      guests: pair.guests.map((guest) => ({
        ...guest,
        busyUntil: guest.room === ROOM ? mine : theirs,
      })),
    }
    const inside = walkedIn(start, isUp)
    const isServed = (state: GameState) =>
      guestIn(state, "room-1").cup !== undefined
    const states = untilSo(inside, isServed, NEVER)
    for (const state of states) {
      expect(isUpset(guestIn(state).doing)).toBe(true)
      expect(stateOf(state, world)).toBe(state)
    }
    // She leaves, and they go once they are calm: not at once with the other.
    const left = walk(states.at(-1)!, -inwards as -1 | 1).at(-1)!
    const later = untilSo(left, hasCup, NEVER)
    for (const { guests } of later)
      expect(
        guests.filter(
          ({ plan }) => plan === "getCoffee" || plan === "atMachine",
        ).length,
      ).toBeLessThanOrEqual(1)
  })

  it.each([
    ["get up", isUp],
    ["have just stood up", hasStood],
  ])("goes later if somebody walks in on them as they %s", (_, isSo) => {
    const start = wanting(true, { change: { busyUntil: 10 * HOUR + 10 } })
    const inside = walkedIn(start, isSo)
    expect(isUpset(guestIn(inside).doing)).toBe(true)
    expect(stateOf(inside, world)).toBe(inside)
    const left = walk(inside, -inwards as -1 | 1).at(-1)!
    const later = untilSo(left, hasCup, NEVER)
    expect(plansOf(later)).toEqual(WAY.slice(0, 3))
    for (const state of later) expect(stateOf(state, world)).toBe(state)
  })
})

describe("how much each wants one", () => {
  const all = Array.from(
    { length: 60 },
    (_, seed) => busyMorning(world, { seed, players: ["ann"] }).guests,
  ).flat()

  it("is nothing for about one in five, and rises at a rate of their own", () => {
    const none = all.filter(({ craving }) => craving === undefined)
    expect(none.length / all.length).toBeGreaterThan(0.1)
    expect(none.length / all.length).toBeLessThan(0.3)
    const rates = all.flatMap(({ craving }) => craving?.rises ?? [])
    expect(new Set(rates).size).toBeGreaterThan(20)
  })

  it("is secret: nothing that draws, says or shows anything asks for it", () => {
    for (const folder of ["src/ui", "src/render", "src/session"])
      for (const file of readdirSync(folder, { recursive: true })) {
        const path = join(folder, file.toString())
        if (!/\.tsx?$/.test(path)) continue
        expect(readFileSync(path, "utf8"), path).not.toMatch(/\bcraving/i)
      }
  })
})

it("is fetched from beside the machine, out of the way of the doors", () => {
  expect(isStuckIn(world, {}, beside, CONFIG)).toBe(false)
  expect(roomAt(world, beside)).toBe("lobby")
  for (const { x, y, width, height } of world.rooms.lobby.doors) {
    const [dx, dy] = [beside.x - x - width / 2, beside.y - y - height / 2]
    expect(Math.hypot(dx, dy)).toBeGreaterThan(2 * CONFIG.unitsPerTile)
  }
})
