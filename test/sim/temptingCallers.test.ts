import { describe, expect, it } from "vitest"
import { priceFor } from "@/src/sim/booked"
import { stepBookings } from "@/src/sim/bookings"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type CallerId } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { happinessOf, starsOf } from "@/src/sim/stays"
import { quietInn as world } from "../quietInn"
import { bookedIn, evening, movedIn, ROOMS, when } from "./bookingCalls"
import { cupsIn, isMade, wanting, withCups } from "./coffeeTime"
import { NEVER, untilSo } from "./downstairs"
import { at, DAY, minutesOf } from "./saturday"

const { stars, bookings: rules, roomPrices } = CONFIG
const [ROOM] = ROOMS

describe("the man who minds everything", () => {
  const settled = movedIn("fussy", ROOM)
  const guest = bookedIn(settled)!
  const others = (({ booked: _, ...rest }: Guest): Guest => {
    void _
    return rest
  })(guest)

  it("pays double", () => {
    expect(priceFor(settled, "fussy", ROOM, CONFIG)).toBe(2 * roomPrices[ROOM])
  })

  it("minds each thing twice as much as others do", () => {
    const bothers = [
      [{ sawLitter: true }, stars.sawLitter],
      // Shabby is one thing.
      [{ sawCobwebs: true, sawBrokenFloor: true }, stars.sawCobwebs],
      [{ woken: 1 }, stars.woken],
    ] as const satisfies readonly (readonly [Partial<Guest>, number])[]
    for (const [change, costs] of bothers) {
      const before = happinessOf(others, CONFIG)
      expect(happinessOf({ ...others, ...change }, CONFIG)).toBe(before + costs)
      expect(happinessOf({ ...guest, ...change }, CONFIG)).toBe(
        before + 2 * costs,
      )
    }
  })

  it("is no more pleased than others, and gives one star at the least", () => {
    expect(happinessOf({ ...guest, madeUp: true }, CONFIG)).toBe(
      happinessOf({ ...others, madeUp: true }, CONFIG),
    )
    const cross = { ...guest, woken: 2, sawLitter: true } as const
    expect(starsOf(cross, CONFIG)).toBe(stars.least)
  })

  it("has less patience at the desk than anybody", () => {
    const patience = Object.values(CONFIG.personalities).map(
      (each) => each.patience,
    )
    expect(CONFIG.personalities[guest.personality].patience).toBe(
      Math.min(...patience),
    )
    expect(stateOf(settled, world)).toBe(settled)
  })
})

describe("the man with the thermos", () => {
  /** Somebody who is at the machine, and has just filled what they have with them. */
  const filled = (booked?: CallerId) => {
    const change = booked && { booked, cameLater: true as const }
    const start = withCups(wanting(true, { change }), 8)
    return untilSo(
      start,
      ({ guests: [{ cup }] }) => cup !== undefined,
      NEVER,
    ).at(-1)!
  }

  it("empties the machine, however much is in it", () => {
    expect(cupsIn(filled())).toBe(7)
    expect(isMade(filled("thermos"))).toBe(false)
  })

  it("always drinks coffee, and wants more of it soon", () => {
    const settled = movedIn("thermos", ROOM)
    const { craving, checksOut, cameOn } = bookedIn(settled)!
    expect(craving!.rises).toBe(CONFIG.coffee.rises.to - 1)
    // Long enough to come down for it on some mornings
    expect(checksOut - cameOn).toBeGreaterThan(1)
    expect(stateOf(settled, world)).toBe(settled)
  })

  it("comes down for it on the morning after, once somebody has made some", () => {
    const settled = movedIn("thermos", ROOM)
    const { machine } = world.coffee!
    const made = when(
      settled,
      (state) => minutesOf(state) >= 3 * DAY + CONFIG.coffee.from,
      { within: DAY },
    )
    const full = { done: true, work: 0, cups: CONFIG.coffee.holds }
    const start = { ...made, fixtures: { ...made.fixtures, [machine]: full } }
    const after = when(start, ({ fixtures }) => !fixtures[machine].done)
    expect(bookedIn(after)!.cup).toBeDefined()
  })
})

describe("who phones", () => {
  /** On how many of many evenings somebody does, and who. */
  const callsOf = (paidUp: number) =>
    Array.from({ length: 400 }, (_, seed) => {
      const start = at(evening({ day: 3 }), 3 * DAY + rules.calls.from)
      const bookings = { random: seed * 7919, day: 2 }
      const { bookings: after } = stepBookings(
        innWorld,
        { ...start, bookings, paidUp },
        CONFIG,
      )
      return after.call?.who
    }).filter((who) => who !== undefined)

  it("is any of them, and nobody on some evenings", () => {
    const calls = callsOf(2)
    expect(new Set(calls)).toEqual(new Set(Object.keys(rules.callers)))
    expect(calls.length / 400).toBeCloseTo(rules.percent / 100, 1)
  })

  it("is somebody more often once the inn owes the bank", () => {
    expect(rules.percentOwing).toBeGreaterThan(rules.percent)
    expect(callsOf(1).length / 400).toBeCloseTo(rules.percentOwing / 100, 1)
  })
})
