import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { laterDay } from "@/src/sim/laterDay"
import { dayReportOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { startTrain } from "@/src/sim/train"
import { stepTrouble, withAsked } from "@/src/sim/troubles"
import { starsOf } from "@/src/sim/stays"
import { tick } from "@/src/sim/tick"
import { BY_GUEST } from "../ui/inn"
import { at, DAY, fridayNight, minutesOf, NOBODY_COMES } from "./saturday"
import { guestOf } from "./states"
import { withoutSally } from "./withoutSally"

const { troubles: rules, bedtime } = CONFIG
const { train } = rules
const world = withoutSally(innWorld)
const night = fridayNight(world)

/** The evening of a day, with so many who leave on the next, which brings the train. */
const evening = (day: number, leaving: number): GameState => {
  const late = {
    ...at(night, day * DAY + bedtime.from),
    guests: night.guests.map((guest, i) => ({
      ...guest,
      checksOut: i < leaving ? day + 1 : day + 2,
    })),
  }
  return withAsked(late, "train", day + 1, CONFIG)
}
const begun = (state: GameState) => {
  const [{ at: begins }] = state.troubles.due
  return stepTrouble(world, at(state, begins), CONFIG)
}

describe("the train that all who leave on a day take", () => {
  const { fromDay } = rules
  const day = fromDay + 1
  const takeIt = (leaving: number) =>
    begun(evening(fromDay, leaving)).guests.filter(({ trainAt }) => trainAt)

  it("is there to catch for all who leave on it, and for nobody else", () => {
    const all = takeIt(3)
    expect(all).toHaveLength(3)
    for (const { checksOut, trainAt } of all) {
      expect(checksOut).toBe(day)
      expect(trainAt).toBe(day * DAY + train.leaves)
    }
  })

  it("needs a line", () => {
    expect(takeIt(train.atLeast)).toHaveLength(train.atLeast)
    expect(takeIt(train.atLeast - 1)).toEqual([])
  })

  it("is kept by a save", () => {
    const state = begun(evening(fromDay, 3))
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state), { world })).toMatchObject({
      ...{ ok: true, state: { guests: state.guests } },
    })
  })
})

describe("the report on the evening before", () => {
  const { fromDay } = rules
  const told = (state: GameState, day = fromDay) =>
    dayReportOf(world, state, day, CONFIG).forTrain

  it("tells how many want to be on the train of the next day, if there is one", () => {
    const state = evening(fromDay, 3)
    expect(told(state)).toBe(3)
    const quiet = { ...state.troubles, due: [] }
    expect(told({ ...state, troubles: quiet })).toBe(0)
    expect(told(evening(fromDay, train.atLeast - 1))).toBe(0)
    // That of the morning is gone.
    const next = at(state, (fromDay + 1) * DAY + bedtime.from)
    expect(told(next, fromDay + 1)).toBe(0)
  })
})

describe("the line for the train", () => {
  /** The morning of a day on which so many take it, with nobody else there. */
  const morning = (leaving: number): GameState => {
    const guests = night.guests
      .slice(0, leaving)
      .map((guest) => ({ ...guest, checksOut: 1, alarm: DAY + 7 * 60 }))
    const start = at(night, DAY + CONFIG.wakeToCheckOut.from - 5)
    // The day may be before the first with an event, as Saturday is easiest to begin on.
    const quiet = { random: 1, day: 1, due: [], seen: [] }
    const state = { ...start, ...NOBODY_COMES, guests, troubles: quiet }
    return startTrain(world, state, CONFIG)
  }
  const leaves = DAY + train.leaves
  const linesUp = DAY + train.linesUp
  const played = (start: GameState, to: number, inputs: Inputs = {}) => {
    const states = [start]
    while (minutesOf(states.at(-1)!) < to)
      states.push(tick(world, states.at(-1)!, inputs))
    return states
  }
  const away = (state: GameState): GameState => ({
    ...state,
    players: state.players.map((each) => ({
      ...each,
      place: world.guestRooms["room-1"].guestDestination,
    })),
  })
  const atDesk = (state: GameState, ids = ["ann"]): GameState => ({
    ...state,
    players: ids.map((id) => ({ id, place: BY_GUEST })),
  })
  const all = morning(5)
  const alone = played(away(all), leaves + 40)
  const plansAt = (minutes: number, states = alone) =>
    states
      .find((state) => minutesOf(state) >= minutes)!
      .guests.map(({ plan }) => plan)

  it("has all of them at the desk by the time that they line up, and not long before", () => {
    for (const random of [1, 2, 3]) {
      const states = played(away({ ...all, random }), linesUp + 1)
      const down = all.guests.map(() => "checkOut")
      expect(plansAt(linesUp, states)).toEqual(down)
    }
    expect(plansAt(linesUp - 20)).not.toContain("checkOut")
  })

  it("has who wasn't served in time leave the key and the money, angry, all at once", () => {
    const before = alone.findLast((state) => minutesOf(state) < leaves - 1)!
    expect(before.payments).toEqual([])
    const after = alone.find((state) => minutesOf(state) >= leaves)!
    expect(after.payments).toHaveLength(all.guests.length)
    for (const guest of after.guests) {
      expect(guest).toMatchObject({ plan: "leave" })
      expect(guest.says?.line).toBe("runsToTrain")
      const { stars, reasons } = after.payments.find(
        (each) => each.guest === guest.id,
      )!
      expect(reasons).toContain("longWait")
      expect(stars).toBeLessThan(starsOf(guestOf(before, guest.id), CONFIG))
    }
    expect(Object.values(after.keys).every((key) => key === "rack")).toBe(true)
    // And nobody is left.
    expect(alone.at(-1)!.guests).toEqual([])
  })

  it("makes states that others take", () => {
    for (const state of alone.filter((_, i) => i % 25 === 0)) {
      expect(stateOf(state, world)).toBe(state)
    }
  })

  const unhappyOf = (start: GameState) =>
    played(start, leaves + 1)
      .at(-1)!
      .payments.filter(({ reasons }) => reasons.includes("longWait")).length

  it("can be cleared in time by one who is there, and by two with ease", () => {
    expect(unhappyOf(atDesk(morning(4)))).toBe(0)
    expect(unhappyOf(atDesk(all, ["ann", "bob"]))).toBe(0)
    expect(unhappyOf(away(all))).toBe(all.guests.length)
  })

  it("has them call out for it to who is near, and say it at the desk", () => {
    const lines = played(atDesk(all), leaves)
    const talks = lines.flatMap(({ players }) => players[0].talk?.line ?? [])
    expect(new Set(talks)).toEqual(new Set(["needsTrain", "offToTrain"]))
    const calls = lines.flatMap(({ guests }) =>
      guests.flatMap(({ says }) => says?.line ?? []),
    )
    expect(calls).toContain("callsTrain")
    expect(calls).not.toContain("callsOut")
  })

  it("isn't left before by one who was walked away from", () => {
    const start = alone.find((state) => minutesOf(state) >= linesUp)!
    const [first, ...others] = start.guests
    const snubbed = { ...first, answer: "none" as const, unanswered: 10_000 }
    const then = tick(world, { ...start, guests: [snubbed, ...others] }, {})
    expect(guestOf(then, first.id).plan).toBe("checkOut")
  })

  it("is no matter to one who comes down after it has gone", () => {
    const start = at(alone[0], leaves + 5)
    const late = {
      ...start,
      guests: all.guests.slice(0, 1).map((guest) => {
        const { abed: _, alarm: __, ...up } = guest
        void [_, __]
        return {
          ...{ ...up, doing: "reading" as const, trainAt: leaves },
          checkOutAt: linesUp - 20,
        }
      }),
    }
    const states = played(away(late), leaves + 60)
    const down = states.find(({ guests }) => guests[0].plan === "checkOut")!
    expect(down.guests[0].trainAt).toBeUndefined()
    expect(tick(world, down, {}).guests[0].plan).toBe("checkOut")
  })
})

describe("a game that begins on the evening before", () => {
  const eve = laterDay(innWorld, {
    ...{ seed: 3, players: ["ann", "bob"], event: "train" },
  })
  const { day } = eve.troubles

  it("is one that others take, just before bedtime, with a train to come", () => {
    expect(stateOf(eve, innWorld)).toBe(eve)
    const today = todayOf(eve, CONFIG)
    expect(today).toBe(day - 1)
    const isLate = minutesOf(eve) - today * DAY
    expect(isLate).toBeLessThan(bedtime.from)
    expect(isLate).toBeGreaterThan(bedtime.from - 30)
    const { forTrain } = dayReportOf(innWorld, eve, today, CONFIG)
    expect(forTrain).toBeGreaterThan(train.atLeast)
  })

  it("has all of them in line on the next morning", () => {
    const bed = innWorld.rooms["manager-room"].markers["by-bed"]
    const inBed = eve.players.map((player) => ({
      ...{ ...player, place: bed, inBed: day - 1 },
    }))
    let state: GameState = { ...at(eve, day * DAY - 60), players: inBed }
    while (minutesOf(state) < day * DAY + train.linesUp)
      state = tick(innWorld, state, {})
    const all = state.guests.filter(({ trainAt }) => trainAt)
    expect(all.length).toBeGreaterThan(train.atLeast)
    for (const { plan } of all) expect(plan).toBe("checkOut")
  })
})
