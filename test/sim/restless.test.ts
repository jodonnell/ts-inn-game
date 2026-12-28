import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { restlessnessAt } from "@/src/sim/restless"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { guestIn, morning, NEVER, untilSo } from "./downstairs"
import { DAY, HOUR, minutesOf } from "./saturday"
import { busyMorning } from "./busyMorning"

/*
 * How much guests want to get out of their room: see restless.ts.
 */

const { restless } = CONFIG
const { full, byDay, evening } = restless
const levelOf = (state: GameState) =>
  restlessnessAt(guestIn(state), minutesOf(state), CONFIG)

type Someone = Pick<Guest, "plan" | "abed" | "doing" | "restless">
/** Somebody up in their room since this minute, who was fine by then. */
const inRoomSince = (at: number): Someone => ({
  ...{ plan: "stay", doing: "reading" },
  restless: { level: 0, at, rises: restless.rises.from },
})
const after = (minutes: number, from: number, change: Partial<Someone> = {}) =>
  restlessnessAt({ ...inRoomSince(from), ...change }, from + minutes, CONFIG)

describe("how much a guest wants to get out", () => {
  it("rises while they are up in their room, faster by day, and most in the evening", () => {
    const [night, day, eve] = [1 * HOUR, 12 * HOUR, evening.from].map((from) =>
      after(HOUR, from),
    )
    expect(night).toBeGreaterThan(0)
    expect(day).toBeGreaterThan(night)
    expect(eve).toBeGreaterThan(day)
    // Also over all of these at once, and on any day
    const { from, to } = byDay
    const [before, long] = [from - 10, to - from + 20]
    expect(after(30, before)).toBe(30 * restless.rises.from + 20 * byDay.adds)
    expect(after(30, before)).toBe(after(30, before + 3 * DAY))
    expect(after(long, before)).toBe(full)
  })

  it("falls while they are out or down in the lobby, or asleep", () => {
    const high = { level: full, at: 12 * HOUR, rises: restless.rises.from }
    for (const change of [
      { plan: "out", doing: undefined },
      { plan: "sit", doing: "sitting" },
      { plan: "goSit", doing: undefined },
      { doing: "sleeping", abed: true },
    ] as const) {
      const left = [10, 20, 600].map((minutes) =>
        after(minutes, 12 * HOUR, { restless: high, ...change }),
      )
      expect(left[0]).toBeLessThan(full)
      expect(left[1]).toBeLessThan(left[0])
      expect(left[2]).toBe(0)
    }
  })

  it("keeps nobody in for more than about 3 hours by day", () => {
    expect(after(3 * HOUR, byDay.from)).toBe(full)
    expect(after(HOUR, byDay.from)).toBeLessThan(restless.goFrom)
  })

  it("goes at a rate of each guest's own, from nothing as the game starts", () => {
    const all = Array.from({ length: 20 }, (_, seed) =>
      busyMorning(world, { seed, players: ["ann"] }),
    ).flatMap(({ guests }) => guests.map((guest) => guest.restless))
    for (const { level, rises } of all) {
      expect(level).toBe(0)
      expect(rises).toBeGreaterThanOrEqual(restless.rises.from)
      expect(rises).toBeLessThan(restless.rises.to)
    }
    expect(new Set(all.map(({ rises }) => rises)).size).toBeGreaterThan(50)
  })

  it("turns as they leave their room, and as they come back", () => {
    const start = morning()
    const down = untilSo(start, (state) => guestIn(state).plan === "goUp")
    const up = untilSo(down.at(-1)!, (state) => guestIn(state).plan === "stay")
    const states = [...down, ...up.slice(1)]
    const left = states.findIndex((state) => guestIn(state).plan !== "stay")
    const levels = states.map(levelOf)
    // Never by more than in a minute, however it goes
    const most = Math.max(restless.falls, restless.rises.to + byDay.adds)
    levels
      .slice(1)
      .forEach((level, i) =>
        expect(Math.abs(level - levels[i])).toBeLessThanOrEqual(most),
      )
    expect(levels[left]).toBeGreaterThanOrEqual(levels[0])
    expect(levels.at(-1)).toBeLessThan(levels[left])
    const later = untilSo(
      states.at(-1)!,
      (state) => minutesOf(state) > minutesOf(states.at(-1)!) + 30,
      NEVER,
    )
    expect(levelOf(later.at(-1)!)).toBeGreaterThan(levels.at(-1)!)
    for (const state of [...states, ...later].filter((_, i) => i % 40 === 0))
      expect(stateOf(state, world)).toBe(state)
  })

  it("is the same with players in other rooms", () => {
    const { "room-1": one, "room-2": other } = world.guestRooms
    const places = { ann: one.guestDestination, bob: other.guestDestination }
    const [far, near] = [morning(), morning({ players: places })].map((start) =>
      tick(world, start, {}, NEVER),
    )
    expect(guestIn(near).restless).toEqual(guestIn(far).restless)
  })
})
