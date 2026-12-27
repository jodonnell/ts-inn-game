import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { dayOf, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { isOnPhone, ringHeardAt } from "@/src/sim/phone"
import { seedRandom } from "@/src/shared/sim/random"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { toldTo } from "@/src/sim/talking"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { askedAt, saidOut } from "./heard"
import {
  at,
  DAY,
  drawnToday,
  fridayNight,
  HOUR,
  minutesOf,
  NO_TROUBLE,
  until,
} from "./saturday"
import { asleepSince, awakeSince, outOfBed, onlyResting } from "./tired"
import { dusted } from "../dusted"
import { heardAt } from "@/src/sim/hearing"
import { PRESS, guestOf, playerOf } from "./states"
import { busyMorning } from "./busyMorning"

const { phone: rules, playerHalfSize: half } = CONFIG
const PHONE = world.phone!
const { x: MIDDLE } = middleOf(PHONE)
const { behind, front } = world.counter!
const BEHIND: Place = { x: MIDDLE, y: behind.y + behind.height - half - 1 }
const IN_FRONT: Place = { x: MIDDLE, y: front.y + half + 1 }
/** In the lobby, and out of reach of the phone. */
const APART: Place = world.rooms.lobby.markers["front-door"]
const RING_STEPS = stepsIn(rules.ringMinutes, CONFIG)

const CALLER = "sleeper-room-3-1"
const CALLS = 9 * HOUR
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(world, state, inputs)
/** With the caller changed, and without what is undefined in the change. */
const withGuest = (state: GameState, change: Partial<Guest>): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.id === CALLER
      ? (Object.fromEntries(
          Object.entries({ ...each, ...change }).filter(
            ([, value]) => value !== undefined,
          ),
        ) as Guest)
      : each,
  ),
})
const placed = (
  state: GameState,
  places: Readonly<Record<string, Place>>,
): GameState => ({
  ...state,
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
})

/** Everybody who stays reads in bed all day, and one is about to call. */
const aboutToCall = (
  places: Readonly<Record<string, Place>> = { ann: BEHIND },
): GameState => {
  const game = busyMorning(world, { seed: 1, players: ["ann"] })
  const state: GameState = {
    ...{ ...game, mud: [], ...dusted(world) },
    mice: { "room-3": "gone" },
    phone: {
      ...game.phone,
      day: 0,
      calls: [{ at: CALLS, by: CALLER, what: "towel" }],
    },
    guests: game.guests
      .filter(({ wasHere }) => wasHere)
      .map((guest) => ({
        ...{ ...outOfBed(onlyResting(guest)), doing: "reading" },
        busyUntil: DAY,
        ...awakeSince(8 * HOUR),
      })),
  }
  return placed(at(state, CALLS - 1), places)
}
const rings = ({ phone }: GameState) => phone.rings !== undefined
const ringing = (places?: Readonly<Record<string, Place>>) =>
  until(world, aboutToCall(places), rings).at(-1)!
/** The states of so many steps from one, the first left out. */
const after = (start: GameState, steps: number, inputs: Inputs = {}) => {
  const states: GameState[] = []
  for (let i = 0; i < steps; i += 1)
    states.push(step(states.at(-1) ?? start, inputs))
  return states
}
const asked = (state: GameState) => {
  const { line, since } = playerOf(state).talk!
  return after(state, askedAt(line, since) - state.step).at(-1)!
}

describe("the phone at the front desk", () => {
  it("rings for a guest in their room, and for a while", () => {
    const start = ringing()
    expect(start.phone.rings).toEqual({ by: CALLER, since: start.step })
    const states = after(start, RING_STEPS)
    expect(states.slice(0, -1).every(rings)).toBe(true)
    expect(rings(states.at(-1)!)).toBe(false)
  })

  it("rings long enough to walk to it from the furthest room of the inn", () => {
    const places = Object.values(world.rooms).flatMap(({ markers }) =>
      Object.values(markers),
    )
    const walks = places.map(({ x, y }) => {
      const far = Math.abs(x - IN_FRONT.x) + Math.abs(y - IN_FRONT.y)
      return far / CONFIG.playerSpeed
    })
    // With time to open the doors on the way, and to put down what one does
    const pause = 3 * CONFIG.stepsPerSecond
    expect(RING_STEPS).toBeGreaterThan(Math.max(...walks) + pause)
  })

  it("is answered with E, from both sides of the desk", () => {
    for (const place of [BEHIND, IN_FRONT]) {
      const state = ringing({ ann: place })
      const { tap } = interactionsOf(world, state, playerOf(state), CONFIG)
      expect(tap).toEqual({ kind: "answerPhone" })
      const taken = step(state, { ann: PRESS })
      expect(rings(taken)).toBe(false)
      expect(playerOf(taken).talk).toEqual({
        ...{ guest: CALLER, line: "asksForTowel", since: taken.step },
      })
    }
  })

  it("does nothing when it isn't ringing, nor from out of reach", () => {
    const quiet = aboutToCall()
    expect(interactionsOf(world, quiet, playerOf(quiet), CONFIG).tap).toBeNull()
    const state = ringing({ ann: APART })
    const taken = step(state, { ann: PRESS })
    expect(playerOf(taken).talk).toBeUndefined()
    expect(rings(taken)).toBe(true)
  })

  it("goes ahead of a guest at the desk, who can be talked to after it", () => {
    const state = ringing()
    const waiting: Guest = {
      ...busyMorning(world, { seed: 1, players: ["ann"] }).guests[0],
      ...{ answer: "told" },
    }
    const both = { ...state, guests: [...state.guests, waiting] }
    expect(interactionsOf(world, both, playerOf(both), CONFIG).tap?.kind).toBe(
      "answerPhone",
    )
    const { rings: _, ...silent } = state.phone
    void _
    const over = { ...both, phone: silent }
    expect(interactionsOf(world, over, playerOf(over), CONFIG).tap?.kind).toBe(
      "talk",
    )
  })
})

describe("the phone while a guest at the desk talks", () => {
  const talkingTo = (line: "needsRoom" | "turnedAway") => {
    const state = ringing()
    const waiting: Guest = busyMorning(world, { seed: 1, players: ["ann"] })
      .guests[0]
    const talk = { guest: waiting.id, line, since: state.step }
    const next = step(
      {
        ...state,
        guests: [...state.guests, waiting],
        players: state.players.map((player) => ({ ...player, talk })),
      },
      { ann: PRESS },
    )
    const guest = next.guests.find(({ id }) => id === waiting.id)!
    return { talk: playerOf(next).talk, guest }
  }

  it("can be answered, and the guest waits on", () => {
    const { talk, guest } = talkingTo("needsRoom")
    expect(talk?.line).toBe("asksForTowel")
    expect(guest).toMatchObject({ plan: "wait" })
    expect(guest.ignored).toBeUndefined()
  })

  it("can be answered, and one who was turned away leaves", () => {
    const { talk, guest } = talkingTo("turnedAway")
    expect(talk?.line).toBe("asksForTowel")
    expect(guest.plan).toBe("leave")
  })
})

describe("a call", () => {
  const taken = step(ringing(), { ann: PRESS })

  it("tells the room and the wish, which is kept from then on", () => {
    const { line, since } = playerOf(taken).talk!
    const states = after(taken, askedAt(line, since) - taken.step)
    for (const state of states.slice(0, -1))
      expect(guestOf(state, CALLER).wants).toBeUndefined()
    const now = states.at(-1)!
    expect(guestOf(now, CALLER).wants).toEqual({
      what: "towel",
      since: now.step,
    })
    expect(toldTo(world, now, "ann")?.choices.length).toBeGreaterThan(0)
  })

  it("ends after an answer and their thanks, and they don't call again", () => {
    for (const { id: choice, next } of DIALOGUE.asksForTowel.choices) {
      const answered = step(asked(taken), { ann: { ...NO_INPUT, choice } })
      expect(playerOf(answered).said?.choice).toBe(choice)
      const { line, since } = playerOf(answered).talk!
      expect(line).toBe(next)
      const states = after(answered, saidOut(line, since) - answered.step)
      expect(playerOf(states.at(-2)!).talk).toBeDefined()
      expect(playerOf(states.at(-1)!).talk).toBeUndefined()
      expect(states.at(-1)!.phone.calls).toEqual([])
      // Nothing else has become of them.
      const { wants, calledAt, expects, ...same } = guestOf(
        states.at(-1)!,
        CALLER,
      )
      expect(wants).toBeDefined()
      expect(expects).toBe("now")
      expect(calledAt).toBe(Math.floor(minutesOf(asked(taken))))
      expect(same).toEqual(guestOf(taken, CALLER))
    }
  })

  it("keeps the line busy for who else wants to call, until it is over", () => {
    const other = taken.guests.find(({ id }) => id !== CALLER)!.id
    const calls = [...taken.phone.calls, { at: CALLS, by: other }]
    const busy = { ...taken, phone: { ...taken.phone, calls } }
    const now = asked(busy)
    const waiting = after(now, 100)
    for (const state of waiting) expect(rings(state)).toBe(false)
    const over = until(
      world,
      step(now, { ann: { ...NO_INPUT, choice: "onMyWay" } }),
      rings,
    )
    expect(over.at(-1)!.phone.rings?.by).toBe(other)
    expect(over.at(-2)!.players.some(isOnPhone)).toBe(true)
  })

  it("has the caller go on to their desk, though the call lasts", () => {
    const { interiorEntrance } = world.guestRooms["room-3"]
    const going = withGuest(taken, { doing: "toDesk", place: interiorEntrance })
    const { line, since } = playerOf(going).talk!
    // Nobody answers, and nobody hangs up yet.
    const waits = askedAt(line, since) + stepsIn(rules.answerWithin, CONFIG)
    const states = after(going, waits - going.step - 1)
    expect(playerOf(states.at(-1)!).talk).toBeDefined()
    expect(guestOf(states.at(-1)!, CALLER).doing).toBe("working")
  })

  it("is over once they have waited for an answer for too long, and it counts", () => {
    const now = asked(taken)
    const states = after(now, stepsIn(rules.answerWithin, CONFIG) + 1)
    expect(playerOf(states.at(-3)!).talk).toBeDefined()
    const over = states.at(-1)!
    expect(playerOf(over).talk).toBeUndefined()
    expect(guestOf(over, CALLER).wants).toEqual(guestOf(now, CALLER).wants)
    expect(guestOf(over, CALLER).ignored).toBeUndefined()
    expect(over.phone.calls).toEqual([])
  })

  it("ends in another room, however near that is to the phone", () => {
    const { rooms } = world
    const { x, y } = middleOf(PHONE)
    const place = { x: rooms.lobby.x - CONFIG.unitsPerTile / 8, y }
    expect(roomAt(world, place)).not.toBe("lobby")
    expect(x - place.x).toBeLessThan(rules.cordTiles * CONFIG.unitsPerTile)
    const { talk } = playerOf(taken)
    const away = { ...taken, players: [{ id: "ann", place, talk }] }
    expect(playerOf(step(away)).talk).toBeUndefined()
  })

  it("lasts as far as the cord goes, which is further once the inn has a long one", () => {
    const { unitsPerTile, innShop } = CONFIG
    const { talk } = playerOf(taken)
    /** Whether it goes on for who is so many tiles to the right of the phone. */
    const lastsAt = (tiles: number, innOwns: GameState["innOwns"] = []) => {
      const { x, y } = middleOf(PHONE)
      const place = { x: x + Math.round(tiles * unitsPerTile), y }
      expect(roomAt(world, place)).toBe("lobby")
      // It is the inn's, so it doesn't matter who else is about.
      const players = [
        { id: "ann", place, talk },
        { id: "bob", place: world.rooms["room-1"].markers.entrance },
      ]
      const next = step({ ...taken, innOwns, players })
      return playerOf(next).talk !== undefined
    }
    const { tiles } = innShop.longCord
    expect(tiles).toBeGreaterThan(rules.cordTiles)
    expect(lastsAt(rules.cordTiles - 0.1)).toBe(true)
    expect(lastsAt(rules.cordTiles + 0.1)).toBe(false)
    expect(lastsAt(tiles - 0.1, ["longCord"])).toBe(true)
    expect(lastsAt(tiles + 0.1, ["longCord"])).toBe(false)
  })

  it("ends at any door of the lobby, also with a long cord", () => {
    const { talk } = playerOf(taken)
    for (const { to } of world.rooms.lobby.doors) {
      if (!to) continue
      const place = world.rooms[to.room].markers[to.marker]
      const players = [{ id: "ann", place, talk }]
      const next = step({ ...taken, innOwns: ["longCord"], players })
      expect(playerOf(next).talk).toBeUndefined()
    }
  })

  it("isn't put off with Q, as it says nothing to who is far away", () => {
    const now = asked(taken)
    const same = step(now, { ann: { ...NO_INPUT, choice: "rightWithYou" } })
    expect(playerOf(same).talk).toEqual(playerOf(now).talk)
    expect(playerOf(same).said).toBeUndefined()
  })

  it("ends as they walk off, and comes again if nothing was asked yet", () => {
    const off = (from: GameState) =>
      until(world, from, (state) => !playerOf(state).talk, {
        inputs: () => ({ ann: { ...NO_INPUT, moveX: 1 } }),
      }).at(-1)!
    const early = off(taken)
    expect(guestOf(early, CALLER).wants).toBeUndefined()
    expect(guestOf(early, CALLER).ignored).toBeUndefined()
    const again = until(world, early, rings).at(-1)!
    expect(again.phone.rings?.by).toBe(CALLER)
    const gone = minutesOf(again) - minutesOf(taken)
    expect(gone).toBeGreaterThan(rules.again.from - 2)
    expect(gone).toBeLessThan(rules.again.to + 2)

    const late = off(asked(taken))
    expect(guestOf(late, CALLER).wants).toBeDefined()
    expect(guestOf(late, CALLER).ignored).toBeUndefined()
    expect(late.phone.calls).toEqual([])
  })

  it.each(["briefly", "forGood"] as const)(
    "comes again when who took it is gone %s before it was asked",
    (away) => {
      const gone = step(taken, { ann: { ...NO_INPUT, away } })
      expect(playerOf(gone).talk).toBeUndefined()
      expect(until(world, gone, rings).at(-1)!.phone.rings?.by).toBe(CALLER)
    },
  )

  it("is only for the first of two who press at once", () => {
    const state = ringing({ ann: BEHIND, bob: IN_FRONT })
    const both = step(state, { ann: PRESS, bob: PRESS })
    expect(playerOf(both).talk?.guest).toBe(CALLER)
    expect(playerOf(both, "bob").talk).toBeUndefined()
    expect(rings(both)).toBe(false)
  })

  it("goes on while the other player is in the caller's room or anywhere", () => {
    const room = world.guestRooms["room-3"].guestDestination
    let state = ringing({ ann: BEHIND, bob: room })
    state = step(state, { ann: PRESS })
    expect(guestOf(asked(state), CALLER).wants).toBeDefined()
    // They hear nothing of it there.
    expect(heardAt(world, state.doors, room, middleOf(PHONE), CONFIG)).toBe(0)
  })
})

describe("a call that nobody takes", () => {
  it("comes a few times that day, and then no more", () => {
    const start = aboutToCall({ ann: APART })
    const states = until(
      world,
      start,
      (state) => minutesOf(state) >= rules.until + HOUR,
    )
    const starts = states.filter(
      (state, i) => rings(state) && !rings(states[i - 1]),
    )
    expect(starts).toHaveLength(rules.tries)
    starts.slice(1).forEach((state, i) => {
      const apart = minutesOf(state) - minutesOf(starts[i])
      expect(apart).toBeGreaterThan(rules.ringMinutes + rules.again.from - 2)
      expect(apart).toBeLessThan(rules.ringMinutes + rules.again.to + 2)
    })
    // It costs them nothing.
    const { calledAt, ...same } = guestOf(states.at(-1)!, CALLER)
    expect(calledAt).toBeDefined()
    expect(same).toEqual(guestOf(start, CALLER))
  })

  it("comes no more once it is evening, nor the next day", () => {
    const start = aboutToCall({ ann: APART })
    const late = (minutes: number) => at(start, minutes)
    const ringsFrom = (state: GameState) =>
      after(state, stepsIn(5, CONFIG)).some(rings)
    expect(ringsFrom(late(rules.until - 5))).toBe(true)
    expect(ringsFrom(late(rules.until))).toBe(false)
    // Before calls are drawn for that day, though they are up
    const up = withGuest(late(DAY + rules.comes.from - 10), {
      busyUntil: 2 * DAY,
      ...awakeSince(DAY + 7 * HOUR),
    })
    expect(ringsFrom(up)).toBe(false)
  })

  it("neither wakes nor bothers anybody", () => {
    const start = aboutToCall({ ann: APART })
    const asleep = {
      ...start,
      guests: start.guests.map((guest) =>
        guest.id === CALLER
          ? guest
          : {
              ...guest,
              ...asleepSince(8 * HOUR),
            },
      ),
    }
    const [first] = until(world, asleep, rings).slice(-1)
    for (const { guests } of after(first, RING_STEPS))
      for (const guest of guests.filter(({ id }) => id !== CALLER))
        expect(guest).toMatchObject({ doing: "sleeping" })
  })
})

describe("a guest who is to call", () => {
  /** Whether it rings within so many minutes. */
  const ringsWithin = (state: GameState, minutes = 20) =>
    after(state, stepsIn(minutes, CONFIG)).some(rings)

  it.each<[string, Partial<Guest>]>([
    ["asleep", asleepSince(8 * HOUR)],
    ["upset", { doing: { upset: 0 }, busyUntil: undefined }],
    ["about to check out", { checkOutAt: CALLS + rules.freeFor - 5 }],
    [
      "about to go out",
      {
        decided: 0,
        outing: { at: CALLS + rules.freeFor - 5, lasts: 2 * HOUR },
      },
    ],
    ["in want of something already", { wants: { what: "towel", since: 1 } }],
    ["one who has just called", { calledAt: CALLS - 1 }],
  ])("doesn't while they are %s", (_, change) => {
    const start = aboutToCall({ ann: APART })
    expect(ringsWithin(start)).toBe(true)
    // Those who are upset are calm again after a while.
    const minutes = "doing" in change ? CONFIG.backToSleepMinutes - 1 : 20
    expect(ringsWithin(withGuest(start, change), minutes)).toBe(false)
  })

  it("doesn't before the walk-in has a room, or has left", () => {
    const start = aboutToCall({ ann: APART })
    const [walkIn] = busyMorning(world, { seed: 1, players: ["ann"] }).guests
    const early = { ...start, guests: [walkIn, ...start.guests] }
    expect(ringsWithin(early, 10)).toBe(false)
    const settled: Guest = { ...walkIn, plan: "leave" }
    expect(
      ringsWithin({ ...start, guests: [settled, ...start.guests] }, 10),
    ).toBe(true)
  })
})

describe("the calls of a day", () => {
  const morningOf = (day: number, random = 1): GameState => ({
    ...at(aboutToCall({ ann: APART }), day * DAY + rules.comes.from - 5),
    phone: { random, day: -1, calls: [] },
  })
  const drawn = (random: number) =>
    after(morningOf(1, random), stepsIn(10, CONFIG))
      .at(-1)!
      .phone.calls.map((call) => ({ ...call, at: call.at - DAY }))

  it("are none on the first, on which enough goes wrong", () => {
    const start = morningOf(0)
    const evening = rules.until - minutesOf(start)
    expect(after(start, stepsIn(evening, CONFIG)).some(rings)).toBe(false)
  })

  it("are several, and spread over it, so that no part of it has none", () => {
    for (const random of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const calls = drawn(random)
      expect(calls.length).toBeGreaterThanOrEqual(4)
      const times = [
        ...[rules.comes.from, ...calls.map((call) => call.at)],
        rules.comes.to,
      ]
      const waits = times.slice(1).map((time, i) => time - times[i])
      const each = (rules.comes.to - rules.comes.from) / calls.length
      expect(Math.max(...waits)).toBeLessThanOrEqual(2 * each)
      expect(Math.min(...waits)).toBeGreaterThanOrEqual(0)
    }
  })

  it("leave nobody at the desk with nothing to do for long", () => {
    const most = stepsIn(DAY, CONFIG) / 6
    for (const random of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const times = drawn(random).map((call) => call.at)
      for (const [i, time] of times.slice(1).entries())
        expect(stepsIn(time - times[i], CONFIG)).toBeLessThan(most)
    }
  })

  it("can be by one guest twice, but not soon after", () => {
    const start = aboutToCall({ ann: APART })
    const ringsAfter = (minutes: number) =>
      after(
        withGuest(start, { calledAt: CALLS - minutes }),
        stepsIn(20, CONFIG),
      ).some(rings)
    expect(ringsAfter(rules.apart + 1)).toBe(true)
    expect(ringsAfter(rules.apart - 30)).toBe(false)
  })
})

describe("a caller who is kept from it", () => {
  const { before } = world.guestRooms["room-3"].mouse!
  const byDoor = world.guestRooms[before].hallwayEntrance
  const mousy = (state: GameState): GameState => ({
    ...{ ...state, mice: { "room-3": "notYet" } },
    fixtures: { ...state.fixtures, "bed-5": { done: false, work: 0 } },
  })

  it("rings off for a mouse in their room", () => {
    const state = mousy(ringing({ ann: BEHIND, bob: byDoor }))
    const next = step(state)
    expect(rings(next)).toBe(false)
    expect(stateOf(next, world)).toBe(next)
    const talking = mousy(
      step(ringing({ ann: BEHIND, bob: byDoor }), {
        ann: PRESS,
      }),
    )
    const cut = step(talking)
    expect(playerOf(cut).talk).toBeUndefined()
    expect(guestOf(cut, CALLER).wants).toBeUndefined()
    expect(stateOf(cut, world)).toBe(cut)
  })

  it("is forgotten once they are gone", () => {
    const state = ringing()
    const without = {
      ...state,
      guests: state.guests.filter(({ id }) => id !== CALLER),
      keys: { ...state.keys, "room-3": "rack" as const },
    }
    const next = step(without)
    expect(next.phone).toMatchObject({ day: 0, calls: [] })
    expect(rings(next)).toBe(false)
    const { guests, keys } = without
    const cut = step({ ...step(state, { ann: PRESS }), guests, keys })
    expect(playerOf(cut).talk).toBeUndefined()
    expect(cut.phone.calls).toEqual([])
  })

  it("keeps their wish until they go down to check out", () => {
    const wants = { what: "towel", since: 1 } as const
    const start = withGuest(aboutToCall({ ann: APART }), { wants })
    expect(guestOf(step(start), CALLER).wants).toEqual(wants)
    const goes = withGuest(start, { doing: "toBed", checkOutAt: CALLS - 1 })
    const going = guestOf(step(goes), CALLER)
    expect(going.plan).toBe("bringKey")
    expect(going.wants).toBeUndefined()
  })
})

describe("how loud the phone is", () => {
  const { doors: all } = busyMorning(world, { seed: 1, players: ["ann"] })
  const with_ = (isOpen: boolean) =>
    Object.fromEntries(Object.keys(all).map((id) => [id, isOpen]))
  const heard = (place: Place, isOpen = false) =>
    ringHeardAt(world, with_(isOpen), place, CONFIG)
  const { "lobby-door": byLobby } = world.rooms.hallway.markers

  it("is all of it at the desk, less in the hallway, and least in the rooms", () => {
    expect(heard(BEHIND)).toBe(1)
    const end = world.guestRooms["room-5"].hallwayEntrance
    const room = world.guestRooms["room-5"].guestDestination
    expect(heard(byLobby)).toBeLessThan(1)
    expect(heard(end)).toBeLessThan(heard(byLobby))
    expect(heard(room)).toBeLessThan(heard(end))
    expect(heard(room)).toBeGreaterThan(0.1)
  })

  it("is more through open doors", () => {
    expect(heard(byLobby, true)).toBeGreaterThan(heard(byLobby))
  })

  it("is something in every room, as players are to know of it", () => {
    for (const { markers } of Object.values(world.rooms))
      for (const place of Object.values(markers))
        expect(heard(place)).toBeGreaterThan(0.05)
  })
})

/*
 * Whole days in the real inn, from the night before the first calls on. Nobody goes to
 * the phone but where it says so.
 */
const stayingOver = (guest: Guest): Guest => {
  const checksOut = Math.max(guest.checksOut, 2)
  const alarm = guest.alarm! + (checksOut - guest.checksOut) * DAY
  return { ...guest, checksOut, alarm }
}
describe.each([
  { seed: 1, takes: true },
  { seed: 2, takes: false },
  { seed: 3, takes: true },
])(
  "the days of calls with seed $seed, calls taken: $takes",
  ({ seed, takes }) => {
    const night = fridayNight(world, { seed, players: ["ann", "bob"] })
    const start: GameState = {
      // Nor does anything go wrong by chance, which may have guests want things.
      ...{ ...night, ...NO_TROUBLE },
      // Those who would leave on Saturday stay a night more.
      guests: night.guests.map(stayingOver),
      players: [
        { id: "ann", place: BEHIND },
        { id: "bob", place: world.guestRooms["room-4"].hallwayEntrance },
      ],
    }
    const inputsOf = (state: GameState): Inputs => {
      if (!takes) return {}
      const [ann] = state.players
      const { choices } = toldTo(world, state, "ann") ?? { choices: [] }
      if (choices.length > 0)
        return { ann: { ...NO_INPUT, choice: choices[0] } }
      return rings(state) && !ann.talk ? { ann: PRESS } : {}
    }
    const states = until(
      world,
      start,
      (s) => minutesOf(s) >= 3 * DAY + CONFIG.newDay,
      {
        inputs: inputsOf,
        latest: 4 * DAY,
      },
    )
    const starts = states.filter(
      (state, i) => i > 0 && rings(state) && !rings(states[i - 1]),
    )

    it("have several calls, by day, from who can call", () => {
      const first = starts.filter((state) => minutesOf(state) < 2 * DAY)
      expect(first.length).toBeGreaterThanOrEqual(3)
      for (const state of starts) {
        const minute = minutesOf(state) % DAY
        expect(minute).toBeGreaterThanOrEqual(rules.comes.from)
        expect(minute).toBeLessThan(rules.until + 1)
        const { plan, doing } = guestOf(state, state.phone.rings!.by)
        expect(plan).toBe("stay")
        expect(["reading", "working"]).toContain(doing)
      }
    })

    it("have nobody get through twice in a row, or on two lines at once", () => {
      const wishes = states.flatMap((state, i) =>
        state.guests.flatMap(({ id, wants }) => {
          const was = i > 0 && guestOf(states[i - 1], id)?.wants
          return wants && !was ? [{ id, wants, at: minutesOf(state) }] : []
        }),
      )
      expect(wishes.length > 0).toBe(takes)
      wishes.slice(1).forEach(({ wants, id, at: then }, i) => {
        expect(wants.what).not.toBe(wishes[i].wants.what)
        const before = wishes.slice(0, i + 1).findLast((wish) => wish.id === id)
        if (before) expect(then - before.at).toBeGreaterThanOrEqual(rules.apart)
      })
      for (const state of states)
        if (rings(state)) expect(state.players.some(isOnPhone)).toBe(false)
    })

    it("leave nobody stuck, with those who check out gone", () => {
      const last = states.at(-1)!
      expect(last.payments).toHaveLength(
        start.guests.filter(({ checksOut }) => checksOut <= 2).length,
      )
      expect(last.players.every(({ talk }) => !talk)).toBe(true)
      expect(rings(last)).toBe(false)
      for (const guest of last.guests)
        expect(roomAt(world, guest.place)).toBe(guest.room)
    })

    it("make states that others take, and that go on when saved", () => {
      const some = states.filter(
        (state, i) =>
          i % 400 === 0 ||
          // Who takes it does so at once.
          (rings(state) && (takes || i % 20 === 0)) ||
          (state.players[0].talk && i % 20 === 0),
      )
      for (const each of some.map(drawnToday)) {
        // As if only that day had been drawn, as in a game
        const day = dayOf(minutesOf(each), CONFIG)
        const troubles = { ...each.troubles, day }
        const state = { ...each, troubles }
        expect(stateOf(state, world)).toBe(state)
        const read = readSave(writeSave(state), { world })
        if (!read.ok) throw new Error("It can't be read")
        expect(read.state).toEqual(state)
      }
      expect(some.some(rings)).toBe(true)
      expect(dayOf(minutesOf(states.at(-1)!), CONFIG)).toBe(3)
    })
  },
)

it("goes on from a save in mid-ring and in mid-call as without it", () => {
  const mid = after(ringing(), 5).at(-1)!
  const talking = after(step(mid, { ann: PRESS }), 5).at(-1)!
  for (const state of [mid, talking]) {
    const read = readSave(writeSave(state), { world })
    if (!read.ok) throw new Error("It can't be read")
    expect(after(read.state, 200).at(-1)).toEqual(after(state, 200).at(-1))
  }
})

describe("better pipes", () => {
  const { percentFewer } = CONFIG.innShop.betterPipes
  const innOwns = ["betterPipes"] as const
  const GAMES = 300
  /** A guest rings about something that is drawn as they do, or that they tried before. */
  const calling = (what?: "toilet"): GameState => {
    const state = aboutToCall()
    const call = { at: CALLS, by: CALLER, ...(what && { what }) }
    return { ...state, phone: { ...state.phone, calls: [call] } }
  }
  /** What rings in each of many games, if anything, and what is left to come. */
  const callsIn = (start: GameState) =>
    Array.from({ length: GAMES }, (_, i) => {
      const phone = { ...start.phone, random: seedRandom(i) }
      const { calls, rings } = after({ ...start, phone }, 30).at(-1)!.phone
      const [call] = calls
      return { what: rings && call.what, left: calls.length }
    })
  const count = (calls: ReturnType<typeof callsIn>, what?: string) =>
    calls.filter((call) => call.what === what).length
  const usual = callsIn(calling())
  const better = callsIn({ ...calling(), innOwns })

  it("block fewer toilets, but not none, and nobody calls about something else instead", () => {
    expect(percentFewer).toBeGreaterThan(0)
    expect(percentFewer).toBeLessThan(100)
    expect(count(usual)).toBe(0)
    const share = count(better, "toilet") / count(usual, "toilet")
    expect(Math.abs(share - (1 - percentFewer / 100))).toBeLessThan(0.15)
    for (const other of ["towel", "coffee"])
      expect(count(better, other)).toBe(count(usual, other))
    // It is over then, and not put off.
    for (const { what, left } of better) expect(left).toBe(what ? 1 : 0)
  })

  it("don't unblock one that somebody has tried to call about already", () => {
    const start = { ...calling("toilet"), innOwns }
    expect(count(callsIn(start), "toilet")).toBe(GAMES)
  })
})
