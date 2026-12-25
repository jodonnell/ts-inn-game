import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/sim/input"
import { dayReportOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { stepTrain } from "@/src/sim/train"
import { trainEve } from "@/src/sim/trainEve"
import { stepTroubles } from "@/src/sim/troubles"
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

/** The step before a day's evening begins, with so many who leave on the next day. */
const evening = (day: number, leaving: number, random = 1): GameState => ({
  ...at(night, day * DAY + bedtime.from),
  step: at(night, day * DAY + bedtime.from).step - 1,
  guests: night.guests.map((guest, i) => ({
    ...guest,
    checksOut: i < leaving ? day + 1 : day + 2,
  })),
  troubles: { random, day },
})
const drawn = (state: GameState) => stepTrain(world, state, CONFIG).troubles

describe("the train that all who leave on a day take", () => {
  it("is drawn on the evening before, about as often as it says", () => {
    const count = 400
    const drawnOn = Array.from({ length: count }, (_, i) =>
      drawn(evening(rules.fromDay, train.atLeast, 7919 * i + 1)),
    )
    const days = drawnOn.flatMap(({ trainOn }) => trainOn ?? [])
    expect(new Set(days)).toEqual(new Set([rules.fromDay + 1]))
    const share = (100 * days.length) / count
    expect(share).toBeGreaterThan(train.percent * 0.7)
    expect(share).toBeLessThan(train.percent * 1.3)
  })

  const always = {
    ...CONFIG,
    troubles: { ...rules, train: { ...train, percent: 100 } },
  }
  const runs = (state: GameState) =>
    stepTrain(world, state, always).troubles.trainOn !== undefined

  it("needs a line, and is never on the first days", () => {
    const { fromDay } = rules
    expect(runs(evening(fromDay, train.atLeast))).toBe(true)
    expect(runs(evening(fromDay, train.atLeast - 1))).toBe(false)
    expect(runs(evening(fromDay - 1, train.atLeast))).toBe(true)
    expect(runs(evening(fromDay - 2, train.atLeast))).toBe(false)
  })

  it("is drawn once an evening", () => {
    const before = evening(rules.fromDay, train.atLeast)
    for (const steps of [-1, 1, 100]) {
      const other = { ...before, step: before.step + steps }
      expect(stepTrain(world, other, always).troubles).toBe(other.troubles)
    }
  })

  it("is all that goes wrong on its day, and is over as the next begins", () => {
    const day = rules.fromDay + 1
    for (let random = 1; random < 40; random += 1) {
      const morning = {
        ...at(night, day * DAY + CONFIG.newDay + 1),
        troubles: { random, day: day - 1, trainOn: day },
      }
      const { troubles } = stepTroubles(world, morning, CONFIG)
      expect(troubles).toEqual({ random: troubles.random, day, trainOn: day })
      const next = { ...at(morning, minutesOf(morning) + DAY), troubles }
      expect(stepTroubles(world, next, CONFIG).troubles.trainOn).toBeUndefined()
    }
  })

  it("is kept by a save, and is today's or tomorrow's, with nothing else", () => {
    const of = (troubles: Partial<GameState["troubles"]>): GameState => ({
      ...at(night, DAY + 12 * 60),
      troubles: { random: 1, day: 1, ...troubles },
    })
    for (const trainOn of [1, 2]) {
      const state = of({ trainOn })
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state), { world })).toMatchObject({
        ...{ ok: true, state: { troubles: state.troubles } },
      })
    }
    const mouseAt = DAY + 13 * 60
    expect(stateOf(of({ trainOn: 2, mouseAt }), world)).not.toBeNull()
    for (const wrong of [
      { trainOn: 0 },
      { trainOn: 3 },
      { trainOn: 1, mouseAt },
    ])
      expect(stateOf(of(wrong), world)).toBeNull()
  })
})

describe("the report on the evening before", () => {
  const { fromDay } = rules
  const told = (trainOn?: number) => {
    const state = evening(fromDay, 3)
    const troubles = { ...state.troubles, ...(trainOn && { trainOn }) }
    return dayReportOf(world, { ...state, troubles }, fromDay, CONFIG).forTrain
  }

  it("tells how many want to be on the train of the next day, if there is one", () => {
    expect(told(fromDay + 1)).toBe(3)
    expect(told()).toBe(0)
    // That of the morning is gone.
    expect(told(fromDay)).toBe(0)
  })
})

describe("the line for the train", () => {
  /** The morning of a day on which so many take it, with nobody else there. */
  const morning = (leaving: number): GameState => {
    const guests = night.guests
      .slice(0, leaving)
      .map((guest) => ({ ...guest, checksOut: 1, alarm: DAY + 7 * 60 }))
    const start = at(night, DAY + CONFIG.wakeToCheckOut.from - 5)
    return {
      ...{ ...start, ...NOBODY_COMES, guests },
      troubles: { random: 1, day: 1, trainOn: 1 },
    }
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
  const eve = trainEve(innWorld, { seed: 3, players: ["ann", "bob"] })

  it("is one that others take, just before bedtime, with a train to come", () => {
    expect(stateOf(eve, innWorld)).toBe(eve)
    expect(eve.players.map(({ id }) => id)).toEqual(["ann", "bob"])
    const day = todayOf(eve, CONFIG)
    expect(eve.troubles.trainOn).toBe(day + 1)
    const isLate = minutesOf(eve) - day * DAY
    expect(isLate).toBeLessThan(bedtime.from)
    expect(isLate).toBeGreaterThan(bedtime.from - 30)
    const { forTrain } = dayReportOf(innWorld, eve, day, CONFIG)
    expect(forTrain).toBeGreaterThan(train.atLeast)
  })

  it("has all of them in line on the next morning", () => {
    const { trainOn } = eve.troubles
    const bed = innWorld.rooms["manager-room"].markers["by-bed"]
    const inBed = eve.players.map((player) => ({
      ...{ ...player, place: bed, inBed: trainOn! - 1 },
    }))
    let state: GameState = { ...at(eve, trainOn! * DAY - 60), players: inBed }
    while (minutesOf(state) < trainOn! * DAY + train.linesUp)
      state = tick(innWorld, state, {})
    expect(state.guests.filter(({ trainAt }) => trainAt)).toHaveLength(
      eve.guests.length,
    )
    for (const { plan } of state.guests) expect(plan).toBe("checkOut")
  })
})
