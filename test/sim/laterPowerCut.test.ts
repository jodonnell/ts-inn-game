import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isRunning } from "@/src/sim/laundry"
import { strikesWith } from "@/src/sim/lightning"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { tick } from "@/src/sim/tick"
import type { GameState, Guest } from "@/src/sim/state"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"
import { middleOf } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_LOBBY } from "../ui/inn"
import { minutesOf, NOBODY_COMES } from "./saturday"
import { awakeSince } from "./tired"

/*
 * The power goes out in a thunderstorm of a later day: see weather.ts.
 */

const { startMinute, bedtime } = CONFIG
const { powerOut, over } = CONFIG.weather.find((spell) => spell.powerOut)!
const { from, by } = powerOut!
const day = Math.floor(from / MINUTES_PER_DAY)
const stepAt = (minute: number) => stepsIn(minute - startMinute, CONFIG)
/** It was out once before, on the first day. */
const MENDED = { back: stepAt(16 * 60) }
/** Ann in the lobby and Bob upstairs, at a time, with nobody new to come. */
const at = (minute: number, change: Partial<GameState> = {}) =>
  gameWith(
    { ann: { place: IN_LOBBY }, bob: { place: IN_HALLWAY } },
    {
      ...{ step: stepAt(minute), power: MENDED, guests: [], ...NOBODY_COMES },
      ...{ mice: { "room-3": "gone" }, ...change },
    },
  )
/** The states from one until something is so, but no later than at a time. */
const until = (
  start: GameState,
  latest: number,
  isSo: (state: GameState) => boolean = () => false,
  inputs: Inputs = {},
) => {
  let state = start
  while (!isSo(state) && minutesOf(state) < latest)
    state = tick(innWorld, state, inputs)
  return state
}

describe("the power on a later day with a thunderstorm", () => {
  it("goes out once, by lightning, and stays on once it is back", () => {
    expect(isPowerOut(until(at(from - 5), from - 1))).toBe(false)
    const out = until(at(from - 5), by, isPowerOut)
    expect(isPowerOut(out)).toBe(true)
    expect(minutesOf(out)).toBeLessThan(from + 1)
    const back = { ...out, power: { back: out.step } }
    expect(isPowerOut(until(back, by + 60, isPowerOut))).toBe(false)
  })

  it("goes out in a game in which it never has before", () => {
    const out = until(at(from - 1, { power: null }), by, isPowerOut)
    expect(isPowerOut(out)).toBe(true)
  })

  it("stays on that day on any other, whatever the weather", () => {
    for (const other of [day - 3, day - 2, day - 1, day + 1, day + 7]) {
      const minute = from + (other - day) * MINUTES_PER_DAY
      const late = minute + 60
      expect(isPowerOut(until(at(minute), late, isPowerOut)), `${other}`).toBe(
        false,
      )
    }
  })

  it("waits for something else to be seen to, but not for ever", () => {
    const loose = { place: IN_HALLWAY, random: 1, sits: 100_000 }
    const wrong = { mice: { "room-3": loose } }
    const held = until(at(from - 1, wrong), by - 1, isPowerOut)
    expect(isPowerOut(held)).toBe(false)
    const seenTo = { ...held, mice: { "room-3": "gone" } as const }
    expect(isPowerOut(tick(innWorld, seenTo, {}))).toBe(true)
    expect(isPowerOut(until(held, by + 1, isPowerOut))).toBe(true)
  })

  it("isn't the third thing at once, however late it gets", () => {
    const loose = { place: IN_HALLWAY, random: 1, sits: 100_000 }
    const [walkIn] = gameWith({}).guests
    const asks: Guest = {
      ...{ ...walkIn, plan: "wait", room: null },
      ...{ waited: null },
    }
    const mousy = { mice: { "room-3": loose } } as const
    const start = at(by + 1, { ...mousy, guests: [asks] })
    expect(isPowerOut(tick(innWorld, start, {}))).toBe(false)
    const promised: Guest = { ...asks, answer: "given" }
    for (const seenTo of [{ guests: [promised] }, { guests: [] }])
      expect(isPowerOut(tick(innWorld, { ...start, ...seenTo }, {}))).toBe(true)
  })

  it("doesn't go out any more in a game that is opened when it is too late", () => {
    const { clearsFrom } = CONFIG.weather.find((spell) => spell.powerOut)!
    const late = at(clearsFrom)
    expect(isPowerOut(until(late, clearsFrom + 90, isPowerOut))).toBe(false)
  })

  it("goes out once in a game that is saved and opened again meanwhile", () => {
    const out = until(at(from - 1), by, isPowerOut)
    const back = { ...out, power: { back: out.step } }
    for (const state of [out, back]) {
      const read = readSave(writeSave(state), (data) => stateOf(data, innWorld))
      if (!read.ok) throw new Error("It can't be read")
      expect(read.state.power).toEqual(state.power)
      const next = tick(innWorld, read.state, {})
      expect(isPowerOut(next)).toBe(isPowerOut(state))
    }
  })

  it("leaves a call alone, while somebody else sees to the fuse box", () => {
    const start = at(from - 1)
    const [walkIn] = gameWith({}).guests
    const guest = {
      ...{ ...walkIn, plan: "stay", doing: "reading", room: "room-1" },
      ...{ place: innWorld.guestRooms["room-1"].guestDestination, wet: false },
      ...{ checksOut: day + 2, decided: day, busyUntil: by },
      ...awakeSince(from),
    } as const
    const talk = { guest: guest.id, line: "asksForTowel", since: start.step }
    const box = innWorld.fuseBox!
    const byBox = {
      x: middleOf(box).x,
      y: box.y + box.height + CONFIG.playerHalfSize + 1,
    }
    const calling = {
      ...{ ...start, guests: [guest] },
      players: [
        { id: "ann", place: middleOf(innWorld.phone!), talk },
        { id: "bob", place: byBox },
      ],
    } as GameState
    const holds = (interactPressed: boolean): Inputs => ({
      bob: { ...NO_INPUT, interactPressed, interactHeld: true },
    })
    const out = until(calling, by, isPowerOut)
    expect(isPowerOut(out)).toBe(true)
    const begun = tick(innWorld, out, holds(true))
    const { workSteps } = CONFIG.power
    const latest = by + (workSteps * MINUTES_PER_DAY) / CONFIG.stepsPerDay
    const back = until(begun, latest, (now) => !isPowerOut(now), holds(false))
    expect(isPowerOut(back)).toBe(false)
    expect(back.step - out.step).toBeLessThanOrEqual(workSteps + 1)
    expect(back.players[0].talk).toEqual(talk)
  })

  it("is back by itself as the rain is over, if nobody has seen to it", () => {
    const out = cutPower(at(over - 2))
    expect(isPowerOut(until(out, over - 1))).toBe(true)
    const back = until(out, over + 1, (state) => !isPowerOut(state))
    expect(isPowerOut(back)).toBe(false)
  })

  it("is never out into the night, when players go to bed", () => {
    for (const spell of CONFIG.weather.filter((each) => each.powerOut)) {
      const itsDay = Math.floor(spell.from / MINUTES_PER_DAY)
      const evening = itsDay * MINUTES_PER_DAY + bedtime.from
      expect(spell.over).toBeLessThanOrEqual(evening)
    }
  })

  it("has no lightning while it doesn't rain, even if nobody mends it", () => {
    const strikes = strikesOf()
    for (const spell of CONFIG.weather) {
      const midnight =
        Math.floor(spell.from / MINUTES_PER_DAY) * MINUTES_PER_DAY
      // As the day goes by itself, and with the power out since before the rain and in it.
      const starts = [
        at(midnight + CONFIG.nightEnd),
        cutPower(at(spell.from - 60)),
        cutPower(at(spell.full)),
      ]
      for (const start of starts) {
        const struckDry: number[] = []
        until(tick(innWorld, start, {}), midnight + 23 * 60, (state) => {
          const now = state.step
          const isStruck = strikesWith(strikes, state, CONFIG).some(
            ({ step }) => step === now,
          )
          if (isStruck && stormStrengthAt(now) === 0)
            struckDry.push(minutesOf(state))
          return false
        })
        expect(struckDry).toEqual([])
      }
    }
  })

  it("has a washer go on then for as long as it still had to run", () => {
    const start = at(over - 10)
    const until5 = Math.floor(minutesOf(start)) + 5
    const washing = {
      ...start,
      laundry: {
        ...start.laundry,
        washer: { sheets: 1, towels: 0, until: until5 },
      },
    }
    const back = until(
      cutPower(washing),
      over + 1,
      (state) => !isPowerOut(state),
    )
    expect(isRunning(back, "washer", CONFIG)).toBe(true)
    expect(isRunning(until(back, over + 7), "washer", CONFIG)).toBe(false)
  })
})
