import { describe, expect, it } from "vitest"
import { MINUTES_PER_DAY, stepsIn, weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { GameState, Guest } from "@/src/sim/state"
import { stormStrengthAt, strikesOf } from "@/src/sim/storm"
import { tick } from "@/src/sim/tick"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_LOBBY } from "../ui/inn"
import { ALL_REPAIRED, minutesOf, NOBODY_COMES } from "./saturday"

/*
 * The weather of the days after the first: see storm.ts.
 */

const HOUR = 60
const stepAt = (minute: number) => stepsIn(minute - CONFIG.startMinute, CONFIG)
const strengthAt = (minute: number) => stormStrengthAt(stepAt(minute))
const dayOfSpell = ({ from }: (typeof CONFIG.weather)[number]) =>
  Math.floor(from / MINUTES_PER_DAY)

describe("the rain of later days", () => {
  it("comes on Sunday and on Tuesday, and is as strong as it gets for hours", () => {
    const days = CONFIG.weather.map((spell) => weekdayOf(dayOfSpell(spell)))
    expect(days).toEqual(["sunday", "tuesday"])
    for (const { full, clearsFrom, strength } of CONFIG.weather) {
      for (const minute of [full, (full + clearsFrom) / 2, clearsFrom])
        expect(strengthAt(minute), `${minute}`).toBeCloseTo(strength, 2)
    }
  })

  it("comes and goes gradually, and is none before and after", () => {
    for (const { from, over } of CONFIG.weather) {
      const strengths = Array.from({ length: over - from + 1 }, (_, i) =>
        strengthAt(from + i),
      )
      expect(strengths[0]).toBe(0)
      expect(strengths.at(-1)).toBe(0)
      strengths.slice(1).forEach((strength, i) => {
        expect(Math.abs(strength - strengths[i])).toBeLessThan(0.05)
      })
      const most = Math.max(...strengths)
      expect(most).toBeLessThanOrEqual(1)
      // Up once, and down once
      const top = strengths.indexOf(most)
      const [up, down] = [strengths.slice(0, top), strengths.slice(top)]
      expect(up).toEqual(up.toSorted((a, b) => a - b))
      expect(down).toEqual(down.toSorted((a, b) => b - a))
      for (const minute of [from - HOUR, over + HOUR])
        expect(strengthAt(minute)).toBe(0)
    }
  })
})

describe("the lightning of later days", () => {
  const [sunday, tuesday] = CONFIG.weather
  const strikesIn = ({ from, over }: typeof sunday) =>
    strikesOf().filter(
      ({ step }) => step >= stepAt(from) && step <= stepAt(over),
    )

  it("strikes in a thunderstorm, again and again, and in no other rain", () => {
    expect(strikesIn(sunday)).toEqual([])
    const strikes = strikesIn(tuesday)
    for (let minute = tuesday.full; minute < tuesday.clearsFrom; minute += HOUR)
      expect(
        strikes.some(
          ({ step }) => step >= stepAt(minute) && step < stepAt(minute + HOUR),
        ),
        `${minute}`,
      ).toBe(true)
  })

  it("leaves the storm of the first day as it is, and comes after all of that", () => {
    const first = strikesOf({ ...CONFIG, weather: [] })
    const all = strikesOf()
    expect(all.slice(0, first.length)).toEqual(first)
    const steps = all.map(({ step }) => step)
    expect(steps).toEqual(steps.toSorted((a, b) => a - b))
    expect(steps.every(Number.isInteger)).toBe(true)
  })
})

describe("the inn while it rains on a later day", () => {
  const middleOf = ({ full, clearsFrom }: (typeof CONFIG.weather)[number]) =>
    (full + clearsFrom) / 2
  const players = { ann: { place: IN_LOBBY }, bob: { place: IN_HALLWAY } }
  const runFor = (start: GameState, minutes: number) => {
    let state = start
    while (minutesOf(state) < minutesOf(start) + minutes)
      state = tick(innWorld, state, {})
    return state
  }
  /** Somebody new comes in then, and somebody who was out comes home. */
  const twoComeAt = (minute: number, innOwns: GameState["innOwns"] = []) => {
    const step = stepAt(minute)
    const [day, now] = [Math.floor(minute / MINUTES_PER_DAY), minute + 1]
    const game = gameWith(players, { step, innOwns, ...ALL_REPAIRED })
    const [guest] = game.guests
    const out: Guest = {
      ...{ ...guest, plan: "out", place: innWorld.wayOut!, busyUntil: now },
      ...{ room: "room-1", wet: false, checksOut: day + 2, decided: day },
    }
    return runFor(
      {
        ...{ ...game, guests: [out], power: { back: 0 } },
        keys: { ...game.keys, "room-1": { kind: "guest", id: guest.id } },
        arrivals: { day, came: 0, due: [now] },
      },
      45,
    )
  }

  it("has mud from who is new and from who comes home, and less with a doormat", () => {
    for (const spell of CONFIG.weather) {
      const { guests, mud } = twoComeAt(middleOf(spell))
      expect(guests.map(({ wet }) => wet)).toEqual([true, true])
      for (const { id } of guests)
        expect(
          mud.some((patch) => patch.id.endsWith(id)),
          id,
        ).toBe(true)
      const { mud: less } = twoComeAt(middleOf(spell), ["doormat"])
      expect(less.length).toBeGreaterThan(0)
      expect(less.length).toBeLessThan(mud.length)
    }
  })

  it("has none on a day without rain", () => {
    const [{ from }] = CONFIG.weather
    const { guests, mud } = twoComeAt(from + MINUTES_PER_DAY)
    expect(guests.map(({ wet }) => wet)).toEqual([false, false])
    expect(mud).toEqual([])
  })

  it("loses no room to it, as only the first storm gets into any", () => {
    for (const { from, over } of CONFIG.weather) {
      const start = gameWith(players, {
        ...{ step: stepAt(from), ...ALL_REPAIRED, ...NOBODY_COMES },
        guests: [],
      })
      const { closedRooms, stormHit } = runFor(start, over - from)
      expect(closedRooms).toEqual([])
      expect(stormHit).toEqual(ALL_REPAIRED.stormHit)
    }
  })
})
