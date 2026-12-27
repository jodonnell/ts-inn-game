import { describe, expect, it } from "vitest"
import { freeBedIn, isNight } from "@/src/sim/bedtime"
import { ceremonyOf } from "@/src/sim/ceremony"
import { stateOf } from "@/src/sim/check"
import { dayOf, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { askedOf, dayReportOf } from "@/src/sim/report"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf, UP_ALL_NIGHT } from "./saturday"

const { from, wakeAt, nightSteps } = CONFIG.bedtime
const ROOM = "manager-room"
const { markers } = inn.rooms[ROOM]
const BY_BED: Place = markers["by-bed"]
const BY_DAYBED: Place = markers["by-daybed"]
const E = { ...NO_INPUT, interactPressed: true, interactHeld: true }

/** The first night, at so many minutes since the first midnight, with players there. */
const evening = (
  places: Readonly<Record<string, Place>> = { ann: BY_BED },
  minutes = DAY + 10,
): GameState => {
  const night = fridayNight(inn, { players: Object.keys(places) })
  const players = Object.entries(places).map(([id, place]) => ({ id, place }))
  return at({ ...night, players }, minutes)
}
const tapOf = (state: GameState, index = 0) =>
  interactionsOf(inn, state, state.players[index], CONFIG).tap
const step = (state: GameState, inputs: Inputs = {}) =>
  frozenTick(inn, state, inputs, UP_ALL_NIGHT)
/** They go to bed, and close the report and all that comes after it as soon as they can. */
const toBed = (state: GameState, id: string, others: Inputs = {}) => {
  let next = step(state, { ...others, [id]: E })
  for (;;) {
    const asked = askedOf(inn, next, id)
    if (!asked) return next
    const choice = asked.choices.at(0) ?? null
    next = step(next, { ...others, [id]: { ...NO_INPUT, choice } })
  }
}
const inBedOf = ({ players }: GameState) => players.map(({ inBed }) => inBed)

/** The states from one on, until nobody is in bed. */
const untilUp = (start: GameState, inputs: Inputs = {}) => {
  const states = [start]
  for (let state = start; inBedOf(state).some((day) => day !== undefined);) {
    if (states.length > CONFIG.stepsPerDay) throw new Error("They never got up")
    states.push((state = step(state, inputs)))
  }
  return states
}

describe("going to bed", () => {
  it("is what E does at the manager's bed from the evening until the new day", () => {
    // The first day has an ending of its own: see stepEnding.test.ts.
    const begins = DAY + from
    expect(tapOf(evening({ ann: BY_BED }, begins))).toEqual({ kind: "goToBed" })
    expect(tapOf(evening({ ann: BY_BED }, begins - 1))).toBeNull()
    const lastMinute = 2 * DAY + CONFIG.newDay - 1
    expect(tapOf(evening({ ann: BY_BED }, lastMinute))).not.toBeNull()
    expect(tapOf(evening({ ann: BY_BED }, lastMinute + 1))).toBeNull()
  })

  it("can't be done from across the room", () => {
    expect(tapOf(evening({ ann: markers["by-desk"] }))).toBeNull()
  })

  it("leaves the daybed to the second, and nothing to a third", () => {
    const start = evening({ ann: BY_BED, bob: BY_DAYBED, cat: BY_DAYBED })
    const free = (state: GameState) => freeBedIn(inn, state, ROOM, CONFIG)?.kind
    expect(free(start)).toBe("bed")
    const one = step(start, { ann: E })
    expect(free(one)).toBe("daybed")
    const two = step(one, { bob: E })
    expect(inBedOf(two)).toEqual([0, 0, undefined])
    expect(free(two)).toBeUndefined()
    expect(tapOf(two, 2)).toBeNull()
  })

  it("has whoever is in bed do nothing else", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = toBed(start, "ann")
    const walked = step(bed, { ann: { ...NO_INPUT, moveX: 1, runs: true } })
    expect(walked.players[0]).toEqual(bed.players[0])
    expect(tapOf(walked)).toBeNull()
  })
})

describe("the night", () => {
  it("is soon over once everybody is in bed, and they get up at 6 AM", () => {
    const states = untilUp(toBed(evening(), "ann"))
    const last = states.at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(minutesOf(last)).toBeGreaterThanOrEqual(DAY + wakeAt)
    expect(states.length).toBeLessThan(5 * CONFIG.stepsPerSecond)
    expect(last.players[0]).toStrictEqual({ id: "ann", place: BY_BED })
  })

  it("ends on the same morning for who goes to bed after midnight", () => {
    const late = evening({ ann: BY_BED }, DAY + 2 * HOUR)
    const last = untilUp(toBed(late, "ann")).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
  })

  it("is for guests the same as one that somebody stays up for", () => {
    const start = toBed(evening(), "ann")
    const slept = untilUp(start).at(-1)!
    let state: GameState = {
      ...start,
      players: [{ id: "ann", place: BY_BED }],
    }
    while (state.step < slept.step) state = step(state)
    expect(slept).toEqual(state)
  })

  it("only makes states that a save can have", () => {
    for (const state of untilUp(toBed(evening(), "ann")))
      expect(stateOf(state, inn)).toEqual(state)
  })

  it("goes at its usual pace while somebody is still up", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const one = toBed(start, "ann")
    expect(isNight(one)).toBe(false)
    expect(step(one).step).toBe(one.step + 1)
    const both = toBed(
      { ...one, players: [one.players[0], { id: "bob", place: BY_DAYBED }] },
      "bob",
    )
    expect(isNight(both)).toBe(true)
    expect(step(both).step).toBe(both.step + nightSteps)
  })

  it("lets who waits for another get up again with E, and not once it is on", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = toBed(start, "ann")
    expect(inBedOf(step(bed, { ann: E }))).toEqual([undefined, undefined])
    const alone = toBed(evening(), "ann")
    expect(inBedOf(step(alone, { ann: E }))).toEqual([0])
  })

  it("doesn't wait for a player whose window is gone", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const gone = { bob: { ...NO_INPUT, away: "briefly" as const } }
    const bed = toBed(start, "ann", gone)
    expect(isNight(bed)).toBe(true)
    const last = untilUp(bed, gone).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(last.players[1].away).toBe(true)
  })

  it("wakes who is in bed at 6 AM too if another stayed up all night", () => {
    const start = evening({ ann: BY_BED, bob: markers["by-desk"] })
    const bed = toBed(start, "ann")
    const almost = at(bed, DAY + wakeAt - 1)
    expect(inBedOf(almost)).toEqual([0, undefined])
    const last = untilUp(almost).at(-1)!
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
    expect(dayOf(minutesOf(last), CONFIG)).toBe(1)
  })
})

describe("the report at the end of the day", () => {
  const paid = (guest: string, room: string, minutes: number) => ({
    ...{ guest, room, amount: 100, fullPrice: 100, stars: 4 },
    reasons: ["mouse"] as const,
    paidAt: stepsIn(minutes - CONFIG.startMinute, CONFIG),
  })
  const SATURDAY = 1

  it("comes as one goes to bed, and holds the night up until it is closed", () => {
    const opened = step(evening(), { ann: E })
    expect(opened.players[0]).toMatchObject({
      ...{ inBed: 0, reads: ceremonyOf([], CONFIG).steps },
    })
    expect(isNight(opened)).toBe(false)
    expect(step(opened).step).toBe(opened.step + 1)
    expect(askedOf(inn, opened, "ann")?.choices).toEqual([])
    const closed = toBed(evening(), "ann")
    expect(closed.players[0].reads).toBeUndefined()
    expect(isNight(closed)).toBe(true)
  })

  it("closes by itself in the morning, for nobody to miss it", () => {
    const opened = at(step(evening(), { ann: E }), DAY + wakeAt - 1)
    const last = untilUp(opened).at(-1)!
    expect(last.players[0]).toStrictEqual({ id: "ann", place: BY_BED })
    expect(minutesOf(last)).toBeCloseTo(DAY + wakeAt, 0)
  })

  it("tells what that day has brought in, also after midnight", () => {
    const payments = [
      paid("pat", "room-1", 10 * HOUR),
      paid("kim", "room-2", DAY + 9 * HOUR),
      paid("lee", "room-3", DAY + 10 * HOUR),
    ]
    const state = { ...evening({ ann: BY_BED }, 2 * DAY + HOUR), payments }
    expect(dayReportOf(inn, state, SATURDAY, CONFIG)).toMatchObject({
      taken: 200,
      checkedOut: [
        { room: "room-2", amount: 100, stars: 4, reasons: ["mouse"] },
        { room: "room-3", amount: 100, stars: 4, reasons: ["mouse"] },
      ],
    })
    expect(dayReportOf(inn, state, 0, CONFIG).taken).toBe(100)
  })

  it("is over in the morning, and what guests have paid until then is one sum", () => {
    const old = [paid("pat", "room-1", 10 * HOUR), paid("kim", "room-2", DAY)]
    // Since the day has begun, with everybody still in bed
    const early = paid("lee", "room-3", DAY + wakeAt - HOUR)
    const before = {
      ...at(step(evening(), { ann: E }), DAY + wakeAt - 1),
      ...{ payments: [...old, early], takenBefore: 50 },
    }
    const [last, up] = untilUp(before).slice(-2)
    expect(last).toMatchObject({ payments: before.payments, takenBefore: 50 })
    expect(up).toMatchObject({ payments: [early], takenBefore: 250 })
    expect(moneyOf(up)).toBe(moneyOf(last))
    expect(dayReportOf(inn, up, SATURDAY, CONFIG)).toMatchObject({
      taken: 100,
    })
  })

  it("tells who checks out on the next day, and what that is to bring", () => {
    const state = evening()
    const [guest] = state.guests
    const stays = { ...guest, plan: "stay", cameOn: 0 } as const
    const guests: Guest[] = [
      { ...stays, id: "kim", room: "room-3", checksOut: 2 },
      { ...stays, id: "pat", room: "room-2", checksOut: 2, cameOn: 1 },
      { ...stays, id: "lee", room: "room-1", checksOut: 3 },
      { ...stays, id: "sam", room: "room-4", checksOut: 2, plan: "leave" },
    ]
    const { roomPrices } = CONFIG
    const leaving = (all: readonly Guest[]) =>
      dayReportOf(inn, { ...state, guests: all }, 1, CONFIG).leaving
    expect(leaving(guests)).toEqual([
      { room: "room-2", about: roomPrices["room-2"] },
      { room: "room-3", about: 2 * roomPrices["room-3"] },
    ])
    // Nothing gives away who writes a review, or how happy anybody is.
    const other = guests.map((each) => ({
      ...{ ...each, reviews: true as const, noTaxi: true as const },
    }))
    expect(leaving(other)).toEqual(leaving(guests))
  })

  it("tells which rooms are left to be made up, and which bins to be emptied", () => {
    const state = evening()
    const messy = {
      ...state,
      fixtures: { ...state.fixtures, "bed-1": { done: false, work: 0 } },
      bins: { ...state.bins, "room-1": 1, "room-2": 1 },
    }
    expect(dayReportOf(inn, messy, 0, CONFIG)).toMatchObject({
      ...{ undone: ["room-1"], binsLeft: ["room-2"] },
      lacks: { "room-1": ["bed"] },
    })
  })

  it("names all that such a room lacks, but not what lies elsewhere", () => {
    const state = evening()
    const with1 = (litter: GameState["litter"]) => ({
      ...{ ...state, litter: { ...state.litter, ...litter } },
      fixtures: { ...state.fixtures, "bed-1": { done: false, work: 0 } },
    })
    const inWash = { "towels-1": { kind: "inWash" } } as const
    const lacksWith = (
      litter: GameState["litter"],
      game: GameState = with1(litter),
    ) => dayReportOf(inn, game, 0, CONFIG).lacks["room-1"]
    expect(lacksWith(inWash)).toEqual(["bed", "towels"])
    const { fixtures } = state
    const made = { ...with1(inWash), fixtures }
    expect(lacksWith({}, made)).toEqual(["towels"])
    const tray = { "tray-1": { kind: "floor", ...inn.desk } } as const
    const report = dayReportOf(
      ...([inn, { ...with1(tray), fixtures, bins: {} }, 0, CONFIG] as const),
    )
    expect([report.undone, report.binsLeft]).toEqual([[], []])
  })

  it("is the only one: none comes while they are up, however quiet it is", () => {
    let state = evening({ ann: BY_BED }, 10 * HOUR)
    for (let i = 0; i < 5 * CONFIG.stepsPerSecond; i += 1) state = step(state)
    expect(state.players[0].reads).toBeUndefined()
    expect(state).not.toHaveProperty("report")
  })
})
