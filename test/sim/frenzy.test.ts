import { expect, it } from "vitest"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import type { EndingPart } from "@/src/sim/ending"
import { frenzyOf } from "@/src/sim/frenzy"
import { tick } from "@/src/sim/tick"
import type { GameState, MouseState } from "@/src/sim/state"
import { OVER, SERVED, startOf } from "../ending"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_HALLWAY, IN_LOBBY, IN_MANAGER_ROOM } from "../ui/inn"

/** How frantic it is with ann somewhere, and bob in bed or beside her. */
const frenzyWith = (change: Partial<GameState> = {}, place = IN_LOBBY) =>
  frenzyOf(innWorld, gameWith({ ann: { place } }, change))
const withMouse = (mouse: MouseState) =>
  frenzyWith({ mice: { "room-3": mouse } })
const LOOSE = { place: IN_LOBBY, random: 1, sits: 1 }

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

it("stays up once somebody has seen the guest, wherever they go then", () => {
  const seen = frenzyWith()
  // Up the hallway, without a word to them
  expect(frenzyWith({}, IN_HALLWAY)).toBe(seen)
  // And back to bed, once they have talked
  const [walkIn, ...others] = gameWith({}).guests
  const heard = { guests: [{ ...walkIn, waited: 0 }, ...others] }
  expect(frenzyWith(heard, IN_MANAGER_ROOM)).toBe(seen)
  expect(frenzyWith({ guests: others }, IN_MANAGER_ROOM)).toBe(seen)
})

it("jumps as a guest screams about a mouse, and eases once it is gone, but not back to calm", () => {
  const [before, loose, gone] = [
    withMouse("notYet"),
    withMouse(LOOSE),
    withMouse("gone"),
  ]
  expect(before).toBe(frenzyWith())
  expect(loose! - before!).toBeGreaterThan(0.2)
  expect(gone).toBeLessThan(loose!)
  expect(gone).toBeGreaterThan(before!)
})

it("stays as it is wherever players go once the mouse has gone", () => {
  const mice = { "room-3": "gone" } as const
  expect(frenzyWith({ mice }, IN_MANAGER_ROOM)).toBe(withMouse("gone"))
})

it("stays silent once the first day has ended, while its report is read and after", () => {
  const { newDay, startMinute } = CONFIG
  const nextDay = stepsIn(MINUTES_PER_DAY + newDay - startMinute, CONFIG)
  for (const change of [{ inBed: 0, reads: 100 }, { inBed: 0 }, {}])
    for (const step of [OVER, OVER + 1, nextDay - 1]) {
      const ann = { ann: { place: IN_LOBBY, ...change } }
      expect(frenzyOf(innWorld, gameWith(ann, { ...SERVED, step }))).toBeNull()
    }
})

it("is over with the first day", () => {
  const { newDay, startMinute } = CONFIG
  const nextDay = stepsIn(MINUTES_PER_DAY + newDay - startMinute, CONFIG)
  expect(frenzyWith({ step: nextDay + 1 })).toBeNull()
})

it("is none while everybody sleeps", () => {
  const abed = { ann: { place: IN_MANAGER_ROOM, inBed: 0 } }
  expect(frenzyOf(innWorld, gameWith(abed))).toBeNull()
})

it("is still from when they are gone for the children, at its most with them, and none under the title", () => {
  const during = (part: EndingPart) =>
    frenzyWith({ ...SERVED, step: startOf(part) + 1 })
  expect(during("asks")).not.toBeNull()
  expect(during("getsKids")).not.toBeNull()
  expect(during("goesOut")).toBeNull()
  expect(during("quiet")).toBeNull()
  expect(during("children")).toBe(1)
  for (const part of ["black", "word1", "word2", "word3"] as const)
    expect(during(part)).toBeNull()
})

it("jumps as the power goes out, and eases once it is back, but not to where it was", () => {
  const mice = { "room-3": "gone" } as const
  const step = 10 * CONFIG.stepsPerSecond
  const [before, out, back] = [null, { out: 0, work: 0 }, { back: 0 }].map(
    (power) => frenzyWith({ mice, power, step })!,
  )
  expect(out - before).toBeGreaterThan(0.15)
  expect(back).toBeLessThan(out)
  expect(back).toBeGreaterThan(before)
})

it("jumps as the wind blows the door open, and eases once that is shut and its mud gone", () => {
  const wind = { blows: 1000 }
  const start = {
    ...gameWith({ ann: { place: IN_LOBBY } }, { step: 999, mud: [] }),
    ...{ mice: { "room-3": "gone" } as const, wind },
  }
  const after = tick(innWorld, start, {})
  const shut = { ...after, mud: [], wind: { ...wind, over: after.step } }
  const [calm, windy, swept] = [start, after, shut].map((state) =>
    frenzyOf(innWorld, state)!,
  )
  expect(windy - calm).toBeGreaterThan(0.15)
  expect(swept).toBeLessThan(windy)
  expect(swept).toBeGreaterThan(calm)
})

it("is nearly at its most with a goose about, and eases once it is gone, above all before", () => {
  const before = { power: { back: 0 } }
  const about = { place: IN_LOBBY, does: "stalks", since: 0 } as const
  const [none, loose, gone] = (["notYet", about, "gone"] as const).map(
    (goose) => frenzyWith({ ...before, goose })!,
  )
  expect(loose - none).toBeGreaterThan(0.3)
  expect(loose).toBeLessThan(1)
  expect(gone).toBeLessThan(loose)
  expect(gone).toBeGreaterThan(none)
})

it("jumps as a crowd comes in by day, and eases once they are all seen to", () => {
  const { arrivals, startMinute } = CONFIG
  const start = stepsIn(arrivals.comes.from - startMinute, CONFIG)
  let state = gameWith({ ann: { place: IN_MANAGER_ROOM } }, { step: start - 1 })
  const calm = frenzyOf(innWorld, state)!
  while (state.arrivals.came === 0) state = tick(innWorld, state, {})
  const crowded = frenzyOf(innWorld, state)!
  const seenTo = frenzyOf(innWorld, { ...state, guests: [] })!
  expect(crowded - calm).toBeGreaterThan(0.15)
  expect(seenTo).toBeLessThan(crowded)
  expect(seenTo).toBeGreaterThan(calm)
})
