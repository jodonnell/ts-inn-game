import { expect, it } from "vitest"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { endingStartOf, type EndingPart } from "@/src/sim/ending"
import { frenzyOf } from "@/src/sim/frenzy"
import { tick } from "@/src/sim/tick"
import type { GameState, LeakState } from "@/src/sim/state"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_LOBBY, IN_MANAGER_ROOM } from "../ui/inn"

/** How frantic it is with ann somewhere, and bob in bed or beside her. */
const frenzyWith = (change: Partial<GameState> = {}, place = IN_LOBBY) =>
  frenzyOf(innWorld, gameWith({ ann: { place } }, change))
const withLeak = (leak: LeakState) => frenzyWith({ leaks: { "room-3": leak } })

it("is none at all until the opening scene is over", () => {
  expect(frenzyWith({ playFrom: null })).toBeNull()
})

it("starts at the least there is, and picks up once somebody sees the guest", () => {
  expect(frenzyWith({}, IN_MANAGER_ROOM)).toBe(0)
  expect(frenzyWith()).toBeGreaterThan(0)
})

it("picks up for everybody when only one of two is in the lobby", () => {
  const both = {
    ann: { place: IN_MANAGER_ROOM },
    bob: { place: IN_LOBBY },
  }
  expect(frenzyOf(innWorld, gameWith(both))).toBe(frenzyWith())
})

it("jumps as a guest shouts about a leak, and eases once it is fixed, but not back to calm", () => {
  const [before, leaking, fixed] = [
    withLeak("notYet"),
    withLeak({ work: 0 }),
    withLeak("fixed"),
  ]
  expect(before).toBe(frenzyWith())
  expect(leaking! - before!).toBeGreaterThan(0.2)
  expect(fixed).toBeLessThan(leaking!)
  expect(fixed).toBeGreaterThan(before!)
})

it("stays as it is wherever players go once the leak has come", () => {
  const leaks = { "room-3": "fixed" } as const
  expect(frenzyWith({ leaks }, IN_MANAGER_ROOM)).toBe(withLeak("fixed"))
})

it("is over with the first day", () => {
  const { newDay, startMinute } = CONFIG
  const nextDay = stepsIn(MINUTES_PER_DAY + newDay - startMinute, CONFIG)
  expect(frenzyWith({ step: nextDay - 1 })).not.toBeNull()
  expect(frenzyWith({ step: nextDay + 1 })).toBeNull()
})

it("is none while everybody sleeps", () => {
  const abed = { ann: { place: IN_MANAGER_ROOM, inBed: 0 } }
  expect(frenzyOf(innWorld, gameWith(abed))).toBeNull()
})

it("is still before the children, at its most with them, and none under the title", () => {
  const during = (part: EndingPart) =>
    frenzyWith({ step: endingStartOf(part) + 1 })
  expect(during("getsKids")).not.toBeNull()
  expect(during("quiet")).toBeNull()
  expect(during("children")).toBe(1)
  for (const part of ["black", "word1", "word2", "word3"] as const)
    expect(during(part)).toBeNull()
})

it("jumps as the power goes out, and eases once it is back, but not to where it was", () => {
  const leaks = { "room-3": "fixed" } as const
  const [before, out, back] = [null, { out: 0, work: 0 }, { back: 0 }].map(
    (power) => frenzyWith({ leaks, power })!,
  )
  expect(out - before).toBeGreaterThan(0.15)
  expect(back).toBeLessThan(out)
  expect(back).toBeGreaterThan(before)
})

it("jumps as the wind blows the door open, and eases once its mud is gone", () => {
  const { firstDay, startMinute } = CONFIG
  const blows = stepsIn(firstDay.wind - startMinute, CONFIG)
  const before = {
    ...gameWith({ ann: { place: IN_LOBBY } }, { step: blows - 1, mud: [] }),
    leaks: { "room-3": "fixed" } as const,
  }
  const after = tick(innWorld, before, {})
  const [calm, windy, swept] = [before, after, { ...after, mud: [] }].map(
    (state) => frenzyOf(innWorld, state)!,
  )
  expect(windy - calm).toBeGreaterThan(0.15)
  expect(swept).toBeLessThan(windy)
  expect(swept).toBeGreaterThan(calm)
})
