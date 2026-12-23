import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { isRising, isUpset, wayToDesk } from "@/src/sim/beds"
import { stateOf } from "@/src/sim/check"
import { cravingAt, NO_COFFEE } from "@/src/sim/coffee"
import { CONFIG, type Config } from "@/src/sim/config"
import { type Inputs, NO_INPUT } from "@/src/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { bedtimeOf, tirednessAt } from "@/src/sim/meters"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { isStuckIn } from "@/src/sim/walking"
import { roomAt } from "@/src/sim/world"
import { guestIn, morning, NEVER, ROOM, untilSo } from "./downstairs"
import { cupsIn, dyingForOne, MACHINE, wanting, withCups } from "./coffeeTime"
import { DAY, HOUR, minutesOf } from "./saturday"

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

  it("has the cup from the machine until they get up, and it is one less", () => {
    for (const state of trip) {
      const { plan } = guestIn(state)
      if (plan === "goSit") expect(hasCup(state)).toBe(true)
      if (["stay", "getCoffee", "goUp"].includes(plan))
        expect(hasCup(state)).toBe(false)
    }
    expect(cupsIn(trip[0])).toBe(coffee.cups)
    expect(cupsIn(trip.at(-1)!)).toBe(coffee.cups - 1)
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
    const reads = wanting(3, { change: { busyUntil } })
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
    expectNone(wanting(6, { change: { craving: undefined } }))
    const craving = { level: 0, at: 10 * HOUR, rises: coffee.rises.from }
    expectNone(wanting(6, { change: { craving } }))
  })
  it("late in the day", () => {
    expectNone(wanting(6, { minutes: coffee.until }))
  })
  it("before players have had the time to fill it, on the first day", () => {
    const early = coffee.firstFrom - HOUR
    const first = wanting(0, { minutes: early })
    const goes = untilSo(first, planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(goes)).toBeGreaterThanOrEqual(coffee.firstFrom)
    const next = wanting(0, { minutes: DAY + early, change: { decided: 1 } })
    const later = untilSo(next, planIs("getCoffee"), NEVER).at(-1)!
    expect(minutesOf(later)).toBeLessThan(DAY + coffee.firstFrom)
  })
  // Mud on the floor keeps the report from coming.
  const { mud } = createGame(world, { seed: 1, players: ["ann"] })
  it("before the report on the first morning has come", () => {
    expectNone({ ...wanting(), report: 0, mud })
  })
  it("but from the second day on, also if it never comes", () => {
    const next = wanting(6, {
      ...{ minutes: DAY + 10 * HOUR, change: { decided: 1 } },
    })
    const states = untilSo({ ...next, report: 0, mud }, hasCup, NEVER)
    expect(states.at(-1)!.report).toBe(0)
  })
  it("with a towel to come", () => {
    const start = wanting(6, { change: { calledAt: 10 * HOUR } })
    const wants = { what: "towel", since: start.step } as const
    const guests = start.guests.map((guest) => ({ ...guest, wants }))
    expectNone({ ...start, guests })
  })
  it("who has to go out soon, and is not late for it", () => {
    const outing = { at: 10 * HOUR + 40, lasts: 2 * HOUR }
    const states = expectNone(wanting(6, { change: { outing } }))
    const gone = states.find(planIs("goOut"))!
    expect(minutesOf(gone) - outing.at).toBeLessThan(5)
  })
})

describe("the report on the first morning", () => {
  const start: GameState = { ...wanting(6, { minutes: 8 * HOUR }), report: 0 }
  const close = { ...NO_INPUT, choice: "playOn" }
  const gone = { ...NO_INPUT, away: "forGood" } as const
  /** Who has just taken up their phone reads on for as long. */
  const soon = coffee.afterReport + CONFIG.byDay.read.to
  /** From when it comes until somebody goes, or for some hours. */
  const play = (inputsAt: (since: number) => Inputs) => {
    const states = [untilSo(start, ({ report }) => report !== 0, NEVER).at(-1)!]
    let came: number | undefined
    while (!planIs("getCoffee")(states.at(-1)!)) {
      const last = states.at(-1)!
      if (
        came === undefined &&
        last.players.some(({ reads }) => reads !== undefined)
      )
        came = minutesOf(last)
      const since = came === undefined ? -1 : minutesOf(last) - came
      if (since > 5 * HOUR) break
      states.push(tick(world, last, inputsAt(since), NEVER))
    }
    const closed = states.findLast(({ players }) =>
      players.some(({ reads, away }) => reads !== undefined && !away),
    )
    return {
      states,
      ...{ came: came!, closed: closed && minutesOf(closed) },
      goes: planIs("getCoffee")(states.at(-1)!)
        ? minutesOf(states.at(-1)!)
        : null,
    }
  }

  it("gives players an hour once the last of them has closed it", () => {
    const { closed, goes, states } = play((since) => ({
      ...(since > 5 && { ann: close }),
      ...(since > 40 && { bob: close }),
    }))
    expect(goes! - closed!).toBeGreaterThanOrEqual(coffee.afterReport - 1)
    expect(goes).not.toBeNull()
    expect(goes! - closed!).toBeLessThan(soon + 5)
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })
  it("has nobody at their desk go down for nothing as it is closed", () => {
    const desk = wayToDesk(world, ROOM)!.down
    const busy = {
      doing: "working",
      place: desk,
      busyUntil: 20 * HOUR,
    } as const
    const guests = start.guests.map((guest) => ({ ...guest, ...busy }))
    const opens = untilSo(
      { ...start, guests },
      ({ players }) => players.some(({ reads }) => reads !== undefined),
      NEVER,
    ).at(-1)!
    let state = opens
    while (minutesOf(state) < minutesOf(opens) + coffee.afterReport - 2) {
      state = tick(world, state, { ann: close, bob: close }, NEVER)
      expect(guestIn(state)).toMatchObject({ plan: "stay", doing: "working" })
    }
    expect(state.players.some(({ reads }) => reads !== undefined)).toBe(false)
  })
  it("has nobody go for a coffee while somebody reads it", () => {
    expect(play(() => ({ ann: close })).goes).toBeNull()
  })
  it("holds nobody back if it comes on a later day", () => {
    const from = DAY + 10 * HOUR
    const next = wanting(6, {
      minutes: from,
      // Who has called already isn't kept by the phone.
      change: { decided: 1, busyUntil: from + 10, calledAt: from },
    })
    let state: GameState = { ...next, report: 0 }
    const inputs = { ann: close, bob: close }
    while (!planIs("getCoffee")(state)) {
      expect(minutesOf(state)).toBeLessThan(from + coffee.afterReport / 2)
      state = tick(world, state, inputs, NEVER)
    }
    expect(state.report).toBeTypeOf("object")
    expect(state.players.some(({ reads }) => reads !== undefined)).toBe(false)
  })
  it("isn't waited for if who has it open is gone", () => {
    const { closed, goes } = play((since) => ({
      // It stays open for them, for when they are back.
      bob: { ...NO_INPUT, away: "briefly" },
      ...(since > 5 && { ann: close }),
    }))
    expect(goes).not.toBeNull()
    expect(goes! - closed!).toBeLessThan(soon + 5)
    const alone = play(() => ({ ann: gone, bob: gone }))
    expect(alone.goes! - alone.came).toBeGreaterThanOrEqual(
      coffee.afterReport - 1,
    )
  })
})

describe("who has a hangover", () => {
  const change = { purpose: "party", hungover: true } as const
  const start = wanting(6, { change })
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
    const trip = tripFrom(wanting(0, { change }))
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
      wanting(6, { change: { ...change, craving } }),
      (state) => minutesOf(state) >= now + 3 * HOUR,
    )
    expect(plansOf(states)).toEqual(["stay"])
  })

  it("never sits down without, if another is at the machine as they get up", () => {
    // Somebody else gets there while they are upset, halfway up.
    const up = untilSo(start, (s) => guestIn(s).seat !== undefined, NEVER)
    const near = up.at(-1)!
    const other: Guest = {
      ...guestIn(wanting(6, { rooms: ["room-1"] }), "room-1"),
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
  const start = wanting(6, { change: { outing } })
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
    const start = wanting(6, { change: { outing } })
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
  it("has a job for players again once the last cup is gone, as at first", () => {
    const last = tripFrom(wanting(1)).at(-1)!
    expect(last.fixtures[MACHINE]).toEqual({ done: false, work: 0 })
    const near = {
      ...last,
      players: last.players.map((player) => ({ ...player, place: beside })),
    }
    const { hold } = interactionsOf(world, near, near.players[0], CONFIG)
    expect(hold?.id).toBe(MACHINE)
  })

  it("holds so many cups, and is full again once it was filled", () => {
    let { fixtures } = wanting()
    for (let had = 1; had <= coffee.cups; had += 1) {
      // Another guest on the same morning
      const last = tripFrom({ ...wanting(), fixtures }).at(-1)!
      expect(cupsIn(last)).toBe(coffee.cups - had)
      ;({ fixtures } = last)
    }
    let filled: GameState = {
      ...{ ...wanting(), fixtures, guests: [] },
      players: [{ id: "ann", place: beside }],
    }
    const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
    const hold = { ...NO_INPUT, interactHeld: true }
    filled = tick(world, filled, { ann: press })
    for (let i = 0; i < machine.workSteps + CONFIG.tapSteps; i += 1)
      filled = tick(world, filled, { ann: hold })
    expect(cupsIn(filled)).toBe(coffee.cups)
  })

  it("is for one at a time, and the next comes a little later", () => {
    const rooms = ["room-1", "room-2", "room-3", "room-4"]
    for (const seed of [1, 2, 3]) {
      const states = untilSo(
        wanting(6, { rooms, seed, minutes: 8 * HOUR }),
        (state) => cupsIn(state) === coffee.cups - rooms.length,
        NEVER,
      )
      for (const { guests } of states) {
        const there = guests.filter(
          ({ plan }) => plan === "getCoffee" || plan === "atMachine",
        )
        expect(there.length).toBeLessThanOrEqual(1)
      }
      const last = states.at(-1)!
      // Each has had one.
      for (const { craving } of last.guests) expect(craving!.level).toBe(0)
      expect(minutesOf(last)).toBeLessThan(12 * HOUR)
    }
  })

  it("is no less for players with a guest at it", () => {
    const there = untilSo(wanting(1), planIs("atMachine"), NEVER).at(-1)!
    const empty = withCups(there, 0)
    const state = {
      ...empty,
      players: empty.players.map((player) => ({ ...player, place: beside })),
    }
    for (const player of state.players) {
      const { hold } = interactionsOf(world, state, player, CONFIG)
      expect(hold?.id).toBe(MACHINE)
    }
  })

  it("loses no cup and makes none as somebody fills it just then", () => {
    const near = untilSo(wanting(0), planIs("atMachine"), NEVER).at(-1)!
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
      expect(cupsIn(now)).toBe(coffee.cups - 1)
      expect(hasCup(now)).toBe(true)
      expect(guestIn(now).noCoffee).toBe(left === 0 ? undefined : true)
    }
  })
})

describe("a guest who finds the machine empty", () => {
  const start = wanting(0)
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
    expect(cupsIn(trip.at(-1)!)).toBe(0)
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
    const filled = tripFrom(withCups(back, 1))
    expect(filled.some(hasCup)).toBe(true)
    expect(guestIn(filled.at(-1)!).noCoffee).toBe(true)
  })
})

it("now and then says something nice of a cup, and never for long", () => {
  const seeds = Array.from({ length: 24 }, (_, seed) => seed)
  const pleased = seeds.filter((seed) => {
    const there = untilSo(wanting(6, { seed }), planIs("goSit"), NEVER)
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
    const [, is] = around(wanting(6, { change: { tired: rested } }))
    expect(is.tired).toBeGreaterThanOrEqual(tiredness.restedAt)
  })
})

it("is fetched on the way to their seat by who works in the lobby", () => {
  const shift = { from: 10 * HOUR, until: 17 * HOUR }
  const change = { purpose: "work", worksHere: true, shift } as const
  const down = untilSo(wanting(6, { change }), planIs("sit"), NEVER)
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
    const pair = wanting(6, { rooms: [ROOM, "room-1"] })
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
    const start = wanting(6, { change: { busyUntil: 10 * HOUR + 10 } })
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
    (_, seed) => createGame(world, { seed, players: ["ann"] }).guests,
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
