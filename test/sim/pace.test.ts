import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { emptyInn } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"
import { busyMorning } from "./busyMorning"

/*
 * New things for players come neither all at once nor hours apart: see pace.ts.
 */

const { pace, arrivals } = CONFIG
const SATURDAY = 1
const NOON = SATURDAY * DAY + 13 * HOUR
const FAR = NOON + 5 * HOUR

/** Somebody who reads in their room, and could call. */
const reader: Guest = {
  ...busyMorning(world, { seed: 1, players: ["ann"] }).guests.find(
    ({ wasHere, room }) => wasHere && room === "room-3",
  )!,
  ...{ plan: "stay", doing: "reading", busyUntil: FAR, checksOut: 3 },
  tired: { level: 0, at: NOON, isFalling: false, rises: 1, falls: 1 },
  restless: { level: 0, at: NOON, rises: 1 },
  alarm: 3 * DAY,
  decided: SATURDAY,
}

type Change = Readonly<{
  news?: readonly number[]
  calls?: readonly number[]
  due?: readonly number[]
  events?: readonly number[]
  guests?: readonly Guest[]
}>
/** The inn at noon or so, with these new things so far, and those to come. */
const inn = (
  { news, calls = [], due = [], events = [], guests = [reader] }: Change,
  now = NOON,
): GameState => {
  const empty = emptyInn(SATURDAY, now - SATURDAY * DAY)
  return {
    ...{ ...empty, guests },
    ...(guests.length > 0 && {
      keys: {
        ...empty.keys,
        "room-3": { kind: "guest" as const, id: reader.id },
      },
    }),
    phone: {
      ...{ ...empty.phone, day: SATURDAY },
      calls: calls.map((at) => ({ at })),
      ...(news && { news }),
    },
    arrivals: { day: SATURDAY, came: 3, due },
    troubles: {
      ...empty.troubles,
      due: events.map((at) => ({ id: "mouse", at })),
    },
  }
}
const isRinging = ({ phone }: GameState) => phone.rings !== undefined
const hasCome = ({ guests }: GameState) =>
  guests.some(({ cameLater }) => cameLater)

/** At what minute something is so, if it is before some other. */
const whenIs = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  until = NOON + 2 * HOUR,
) => {
  let state = start
  while (!isSo(state)) {
    if (minutesOf(state) >= until) return null
    state = tick(world, state, {})
  }
  return minutesOf(state)
}

describe("with two new things just now", () => {
  const news = [NOON - 20, NOON - 5]
  const free = NOON - 20 + pace.within

  it("has a guest call only once the first is long enough ago", () => {
    const at = whenIs(inn({ news, calls: [NOON - 1] }), isRinging)
    expect(at).toBeGreaterThanOrEqual(free)
    expect(at).toBeLessThan(free + 2)
  })

  it("has somebody new come in only then", () => {
    const at = whenIs(inn({ news, due: [NOON - 1], guests: [] }), hasCome)
    expect(at).toBeGreaterThanOrEqual(free)
    expect(at).toBeLessThan(free + 2)
  })

  it("has only one of both come then", () => {
    const start = inn({ news, calls: [NOON - 1], due: [NOON - 1] })
    let state = start
    while (!isRinging(state) && !hasCome(state)) state = tick(world, state, {})
    expect(isRinging(state)).not.toBe(hasCome(state))
    const { news: now } = tick(world, state, {}).phone
    expect(now).toEqual([news[1], Math.floor(minutesOf(state))])
  })
})

it("has a call wait for what is about to go wrong as well", () => {
  const start = inn({
    ...{ news: [NOON - 90, NOON - 5], calls: [NOON - 1] },
    events: [NOON + 20],
  })
  expect(whenIs(start, isRinging, NOON + 19)).toBeNull()
  const alone = inn({ news: [NOON - 90, NOON - 5], calls: [NOON - 1] })
  expect(whenIs(alone, isRinging)).toBeLessThan(NOON + 2)
})

describe("with nothing new for long", () => {
  const news = [NOON - 200, NOON - pace.quiet + 10]

  it("has the next call come sooner", () => {
    const at = whenIs(inn({ news, calls: [FAR, FAR + 60] }), isRinging)
    expect(at).toBeGreaterThanOrEqual(NOON + 9)
    expect(at).toBeLessThan(NOON + 12)
  })

  it("has it come although somebody waits at the desk, who else goes first", () => {
    const waits: Guest = {
      ...busyMorning(world, { seed: 1, players: ["ann"] }).guests.find(
        ({ plan }) => plan === "wait",
      )!,
      place: world.desk,
    }
    const guests = [reader, waits]
    const calls = [NOON - 1]
    const quiet = whenIs(inn({ news, calls, guests }), isRinging)
    expect(quiet).toBeGreaterThanOrEqual(NOON + 9)
    expect(quiet).toBeLessThan(NOON + 12)
  })

  it("has one call again sooner than else, but not at once", () => {
    const calledAt = NOON + 10 - CONFIG.phone.apart + 20
    const start = inn({ news, calls: [FAR], guests: [{ ...reader, calledAt }] })
    expect(whenIs(start, isRinging)).toBeLessThan(NOON + 12)
    const late = { ...reader, calledAt: NOON - 10 }
    const justNow = inn({ news, calls: [FAR], guests: [late] })
    expect(whenIs(justNow, isRinging, NOON + 40)).toBeNull()
  })

  it("has the next guest come sooner if nobody can call, and no other with them", () => {
    const start = inn({ news, due: [FAR, FAR + 60], guests: [] })
    const at = whenIs(start, hasCome)!
    expect(at).toBeGreaterThanOrEqual(NOON + 9)
    expect(at).toBeLessThan(NOON + 40)
    // But not while the sign says that there is no room
    const off = { ...start, noVacancy: true } as GameState
    expect(whenIs(off, hasCome)).toBeNull()
  })

  it("leaves it at that early and late in the day", () => {
    for (const minute of [pace.from - 60, pace.to + 1]) {
      const now = SATURDAY * DAY + minute
      const start = inn(
        { news: [now - 300, now - 290], calls: [FAR + 300] },
        now,
      )
      expect(whenIs(start, isRinging, now + 30)).toBeNull()
    }
  })
})

it("goes on from a game that was saved before there was any of this", () => {
  const start = inn({ calls: [NOON + 5] })
  expect(start.phone.news).toBeUndefined()
  const at = whenIs(start, isRinging)
  expect(at).toBeGreaterThanOrEqual(NOON + 5)
  expect(at).toBeLessThan(NOON + 7)
})

it("is kept in a save, and only as it can be", () => {
  const state = inn({ news: [NOON - 20, NOON - 5], guests: [] })
  expect(stateOf(state, world)).toBe(state)
  const read = readSave(writeSave(state), { world })
  expect(read.ok && read.state.phone.news).toEqual(state.phone.news)
  const three = inn({ news: [NOON - 30, NOON - 20, NOON - 5], guests: [] })
  expect(stateOf(three, world)).toBeNull()
})

it("leaves the first day as it is", () => {
  expect(pace.fromDay).toBe(1)
  expect(arrivals.apart).toBeLessThan(pace.within)
})
