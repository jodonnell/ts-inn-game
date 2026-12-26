import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isToiletBlocked, toiletOf } from "@/src/sim/jobs"
import type { ChoiceId } from "@/src/sim/dialogue"
import { NO_INPUT } from "@/src/shared/sim/input"
import { besideToilet } from "@/src/sim/plumbing"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { keyToGive, toldTo } from "@/src/sim/talking"
import { stepTroubles } from "@/src/sim/troubles"
import { hidingPlaces } from "@/src/sim/vanished"
import { middleOf, type Place } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { HOLD, PRESS, TAP } from "./states"
import { onlyResting } from "./tired"
import { ALL_REPAIRED, at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const COMES = 2 * DAY + 10 * HOUR
const { behind } = world.counter!
const FAR: Place = middleOf(world.rooms["manager-room"].floors[0])
const DESK: Place = {
  x: world.desk.x,
  y: behind.y + behind.height - CONFIG.playerHalfSize - 1,
}

/** A quiet inn, all of whose guests are out for hours, right before he comes. */
const before = (place: Place = DESK): GameState => {
  const night = at(fridayNight(world), COMES - 1)
  const guests = night.guests.map(({ doing: _, abed: __, ...guest }) => {
    void [_, __]
    return {
      ...{ ...guest, checksOut: 5, alarm: 5 * DAY, plan: "out" as const },
      ...{ place: world.wayOut!, busyUntil: COMES + 9 * HOUR, decided: 2 },
      tired: { ...guest.tired, level: 0, at: COMES - 1, isFalling: false },
    }
  })
  return {
    ...{ ...night, ...ALL_REPAIRED, guests, players: [{ id: "ann", place }] },
    maid: { random: 1, day: 2 },
    phone: { ...night.phone, day: 2, calls: [] },
    troubles: {
      ...{ random: 1, day: 2, seen: ["fake-plumber"] },
      due: [{ id: "fake-plumber", at: COMES }],
    },
  }
}
const plumberIn = ({ guests }: Pick<GameState, "guests">) =>
  guests.find(({ plumber }) => plumber)

type Until = (state: GameState) => boolean
/** The first state in which it is so, with every state on the way fit to be saved. */
const play = (from: GameState, isSo: Until, choose?: ChoiceId) => {
  let state = from
  for (let i = 0; !isSo(state); i += 1) {
    if (i > 12_000) throw new Error("It never came to that")
    const told = toldTo(world, state, "ann")
    const isThere = choose !== undefined && told?.choices.includes(choose)
    const input = isThere ? { ...NO_INPUT, choice: choose } : NO_INPUT
    state = frozenTick(world, state, { ann: input })
    if (i % 20 === 0) expect(stateOf(state, world)).toBe(state)
  }
  expect(stateOf(state, world)).toBe(state)
  return state
}
const lineIn = ({ players }: GameState) => players[0].talk?.line
const isAsking: Until = (state) =>
  (toldTo(world, state, "ann")?.choices.length ?? 0) > 0

// It takes him a while to get there, so he does so once.
const there = play(before(), (state) => plumberIn(state)?.plan === "wait")
/** He stands at the desk, and is one of these. */
const comeAs = (plumber: { isReal: boolean; knows: string }) => {
  const guests = there.guests.map((guest) =>
    guest.plumber ? { ...guest, plumber } : guest,
  )
  return { ...there, guests } as GameState
}

const QUESTIONS = {
  askWhoCalled: ["plumberSaysWho", "plumberFumblesWho"],
  askForTools: ["plumberSaysTools", "plumberFumblesTools"],
  askWhatsWrong: ["plumberSaysFault", "plumberFumblesFault"],
} as const
const ASKS = Object.keys(QUESTIONS) as (keyof typeof QUESTIONS)[]

describe("a plumber whom nobody has called", () => {
  it("comes in once on the day it is drawn for, and speaks up at the desk", () => {
    const asked = play(before(), isAsking)
    expect(lineIn(asked)).toBe("plumberOffers")
    expect(toldTo(world, asked, "ann")!.choices).toEqual([
      ...ASKS,
      ...["letHimWork", "sendHimOff"],
    ])
  })

  it("is never the reviewer who is to come in that day", () => {
    const start = before()
    const awaited: GameState = {
      ...start,
      arrivals: { ...start.arrivals, reviewer: true },
    }
    const came = play(awaited, (state) => plumberIn(state) !== undefined)
    expect(plumberIn(came)!.reviews).toBeUndefined()
    expect(came.arrivals.reviewer).toBe(true)
  })

  it("has a good answer to one question only, if he is a fake", () => {
    for (const knows of ASKS)
      for (const ask of ASKS) {
        const [good, fumbled] = QUESTIONS[ask]
        const lines: readonly unknown[] = [good, fumbled]
        const said = play(
          comeAs({ isReal: false, knows }),
          (state) => lines.includes(lineIn(state)),
          ask,
        )
        expect(lineIn(said)).toBe(ask === knows ? good : fumbled)
        // And more can be asked.
        expect(isAsking(play(said, isAsking))).toBe(true)
      }
  })

  it("has a good answer to them all, if he is real", () => {
    for (const ask of ASKS) {
      const [good, fumbled] = QUESTIONS[ask]
      const lines: readonly unknown[] = [good, fumbled]
      const real = comeAs({ isReal: true, knows: ASKS[0] })
      const said = play(real, (state) => lines.includes(lineIn(state)), ask)
      expect(lineIn(said)).toBe(good)
    }
  })

  it("leaves if he is sent off, and nobody wants for anything", () => {
    const start = comeAs({ isReal: false, knows: ASKS[0] })
    const gone = play(start, (state) => !plumberIn(state), "sendHimOff")
    expect(gone.guests.some(({ wants }) => wants)).toBe(false)
  })

  it("is given no room", () => {
    const state = comeAs({ isReal: false, knows: ASKS[0] })
    const [room] = Object.keys(state.keys)
    const keys = { ...state.keys, [room]: { kind: "player", id: "ann" } }
    const guests = state.guests.filter(({ plumber }) => plumber)
    const holding = { ...state, guests, keys } as GameState
    expect(keyToGive(holding, "ann", guests[0].id)).toBeNull()
  })
})

describe("a plumber at work", () => {
  const { toilets, soundFor } = CONFIG.plumber
  const FAKE = { isReal: false, knows: ASKS[0] }
  const REAL = { isReal: true, knows: ASKS[0] }
  const isGone: Until = (state) => !plumberIn(state)
  const isAtWork: Until = (state) => plumberIn(state)?.plan === "plumb"
  const blockedIn = ({ guests, troubles: { clogged = {} } }: GameState) =>
    Object.keys(world.guestRooms).filter(
      (room) => isToiletBlocked(guests, room) || Object.hasOwn(clogged, room),
    )
  /** Somebody wants their toilet seen to. */
  const withBlocked = (state: GameState): GameState => {
    const [first] = state.guests
    const wants = { what: "toilet", since: state.step } as const
    const calledAt = COMES
    return {
      ...state,
      guests: [{ ...first, wants, calledAt }, ...state.guests.slice(1)],
    }
  }

  it("leaves three toilets blocked if he is a fake, and is gone", () => {
    const start = comeAs(FAKE)
    expect(blockedIn(start)).toEqual([])
    const done = play(start, isGone, "letHimWork")
    expect(blockedIn(done)).toHaveLength(toilets)
    for (const room of blockedIn(done))
      expect(toiletOf(world, room)).toBeDefined()
  })

  /** He has been there, and nobody has a room. */
  const empty = () => {
    const start = comeAs(FAKE)
    const guests = start.guests.filter(({ plumber }) => plumber)
    const keys = Object.fromEntries(
      Object.keys(start.keys).map((room) => [room, "rack" as const]),
    )
    return play({ ...start, guests, keys }, isGone, "letHimWork")
  }

  it("blocks them in empty rooms too, where players can see to them", () => {
    const done = empty()
    const [room, ...others] = blockedIn(done)
    expect(others).toHaveLength(toilets - 1)
    const place = besideToilet(world, room, CONFIG)!
    let state: GameState = { ...done, players: [{ id: "ann", place }] }
    state = frozenTick(world, state, { ann: PRESS })
    for (let i = 0; blockedIn(state).includes(room); i += 1) {
      if (i > 2 * CONFIG.toilet.workSteps) throw new Error("It stays blocked")
      state = frozenTick(world, state, { ann: HOLD })
      expect(stateOf(state, world)).toBe(state)
    }
    expect(blockedIn(state)).toEqual(others)
  })

  it("leaves it to who has the room next, or is back in it, to want it seen to", () => {
    const done = empty()
    const [room] = blockedIn(done)
    const [first] = there.guests.filter(({ plumber }) => !plumber)
    const keys = { ...done.keys, [room]: { kind: "guest", id: first.id } }
    const back = { ...done, keys, guests: [{ ...first, room }] } as GameState
    const wanted = frozenTick(world, back, {})
    expect(wanted.guests[0].wants).toMatchObject({ what: "toilet" })
    expect(wanted.troubles.clogged).not.toHaveProperty(room)
    expect(stateOf(wanted, world)).toBe(wanted)
  })

  it("has nobody mind one while they sleep somewhere silly", () => {
    const done = empty()
    const [room] = blockedIn(done)
    const [first] = there.guests.filter(({ plumber }) => !plumber)
    const keys = { ...done.keys, [room]: { kind: "guest", id: first.id } }
    const { id: at, beside: place } = hidingPlaces(world)[0]
    const hides = { at, until: Math.ceil(minutesOf(done)) + HOUR }
    const guests = [{ ...first, room, place, hides }]
    const hidden = { ...done, keys, guests } as GameState
    expect(stateOf(hidden, world)).toBe(hidden)
    const later = frozenTick(world, hidden, {})
    expect(later.guests[0].wants).toBeUndefined()
    expect(later.troubles.clogged).toHaveProperty(room)
  })

  it("leaves them blocked overnight", () => {
    const done = empty()
    const { clogged } = done.troubles
    expect(clogged).toBeDefined()
    const tomorrow = at(done, 3 * DAY + 12 * HOUR)
    expect(stepTroubles(world, tomorrow, CONFIG).troubles.clogged).toEqual(
      clogged,
    )
  })

  it("helps himself if nobody ever answers him", () => {
    const done = play(before(FAR), isAtWork)
    expect(plumberIn(done)!.says?.line).toBe("plumberHelpsHimself")
    play(done, isGone)
  })

  it("helps himself also once he was answered, and then left to wait", () => {
    const start = comeAs(FAKE)
    const kept = stepsIn(CONFIG.keptWaitingMinutes, CONFIG) - 1
    const guests = start.guests.map((guest) =>
      guest.plumber
        ? { ...guest, ...{ answer: "given" as const, waited: 0, kept } }
        : guest,
    )
    const players = [{ id: "ann", place: FAR }]
    const working = play({ ...start, guests, players }, isAtWork)
    expect(plumberIn(working)!.says?.line).toBe("plumberHelpsHimself")
  })

  it("can still be sent off after the first of them", () => {
    const working = play(comeAs(FAKE), isAtWork, "letHimWork")
    const one = play(working, (state) => blockedIn(state).length === 1)
    const { place } = plumberIn(one)!
    const beside = { ...one, players: [{ id: "ann", place }] }
    const tapped = frozenTick(world, beside, { ann: TAP })
    expect(lineIn(tapped)).toBe("plumberAtWork")
    const gone = play(tapped, isGone, "sendHimOff")
    expect(blockedIn(gone)).toHaveLength(1)
  })

  it("goes on if he is let, or told to wait", () => {
    for (const choice of ["letHimWork", "rightWithYou"] as const) {
      const working = play(comeAs(FAKE), isAtWork, "letHimWork")
      const { place } = plumberIn(working)!
      const beside = { ...working, players: [{ id: "ann", place }] }
      const tapped = frozenTick(world, beside, { ann: TAP })
      let asked = play(tapped, isAsking)
      asked = frozenTick(world, asked, { ann: { ...NO_INPUT, choice } })
      expect(stateOf(asked, world)).toBe(asked)
      expect(blockedIn(play(asked, isGone))).toHaveLength(toilets)
    }
  })

  it("mends what is blocked if he is real, and none is for a while", () => {
    const done = play(withBlocked(comeAs(REAL)), isGone, "letHimWork")
    expect(blockedIn(done)).toEqual([])
    expect(done.troubles.soundUntil).toBe(2 + soundFor)
  })

  it("has mended them for so many days, and no longer", () => {
    const night = before()
    const none = { ...night.troubles, due: [] }
    const onDay = (day: number) =>
      stepTroubles(
        world,
        {
          ...at(night, day * DAY + 12 * HOUR),
          troubles: { ...none, soundUntil: 2 + soundFor },
        },
        CONFIG,
      ).troubles.soundUntil
    expect(onDay(1 + soundFor)).toBe(2 + soundFor)
    expect(onDay(2 + soundFor)).toBeUndefined()
  })

  it("mends nothing if he is a fake", () => {
    const start = withBlocked(comeAs(FAKE))
    const [already] = blockedIn(start)
    const done = play(start, isGone, "letHimWork")
    expect(blockedIn(done)).toContain(already)
    expect(done.troubles.soundUntil).toBeUndefined()
  })

  it("passes over a room that is closed meanwhile", () => {
    const working = play(comeAs(FAKE), isAtWork, "letHimWork")
    const rooms = Object.keys(world.guestRooms)
    const closed: GameState = {
      ...working,
      guests: working.guests.filter(({ plumber }) => plumber),
      closedRooms: rooms,
      keys: Object.fromEntries(rooms.map((room) => [room, "rack" as const])),
    }
    expect(plumberIn(play(closed, (state) => !isAtWork(state)))!.plan).toBe(
      "leave",
    )
  })

  it("has whoever is up in their room shout about it", () => {
    const start = comeAs(FAKE)
    const up = start.guests.map((guest) => {
      if (guest.plumber || guest.room === null) return guest
      const place = world.guestRooms[guest.room].guestDestination
      // They want neither a coffee nor to get out for hours.
      const { busyUntil: _, craving: __, ...home } = onlyResting(guest)
      void [_, __]
      const restless = { ...guest.restless, level: 0, at: COMES }
      return { ...home, restless, place, plan: "stay", doing: "toBed" } as const
    })
    const [room] = Object.keys(world.guestRooms)
    const shouts = play(
      { ...start, guests: up },
      ({ guests }) => guests.some(({ says }) => says?.line === "madeItWorse"),
      "letHimWork",
    )
    expect(isToiletBlocked(shouts.guests, room)).toBe(true)
  })
})
