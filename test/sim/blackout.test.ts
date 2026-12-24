import { expect, it } from "vitest"
import { BLACKOUT, blackoutOf, clunksAt } from "@/src/sim/blackout"
import { CONFIG } from "@/src/sim/config"
import { frenzyOf } from "@/src/sim/frenzy"
import { strikesWith } from "@/src/sim/lightning"
import { cutPower } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { nearnessOf } from "@/src/sim/storm"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY } from "../ui/inn"

/*
 * The moment the power goes out: see blackout.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const OUT = 5000
const before = gameWith({ ann: { place: IN_LOBBY } }, { step: OUT })
/** The same so many steps after it went out. */
const after = (steps: number): GameState => ({
  ...cutPower(before),
  step: OUT + steps,
})
const all = Array.from({ length: 10 * SECOND }, (_, i) => after(i))
const parts = all.map((state) => blackoutOf(state, CONFIG))

it("has the lamps fail for a moment, and then all is black for a shorter one", () => {
  expect(blackoutOf(before, CONFIG)).toBeNull()
  const lasts = (part: string) =>
    parts.filter((each) => each === part).length / SECOND
  expect(new Set(parts)).toEqual(new Set(["failing", "black", null]))
  expect(parts).toEqual(
    parts.toSorted((one, other) => order.indexOf(one) - order.indexOf(other)),
  )
  expect(lasts("failing") + lasts("black")).toBeGreaterThan(2.5)
  expect(lasts("failing") + lasts("black")).toBeLessThan(4)
  expect(lasts("black")).toBeGreaterThanOrEqual(0.5)
  expect(lasts("black")).toBeLessThan(lasts("failing"))
})
const order = ["failing", "black", null] as const as readonly unknown[]

it("is nothing once the power is back", () => {
  const back = { ...after(5), power: { back: OUT + 5 } }
  expect(blackoutOf(back, CONFIG)).toBeNull()
})

it("has a last lamp go out as it gets black", () => {
  const { clunks } = BLACKOUT
  expect(clunksAt(0)).toBe(0)
  expect(clunksAt(clunks[1])).toBe(2)
  const black = parts.indexOf("black") / SECOND
  expect(clunksAt(black)).toBe(clunks.length)
  expect(clunksAt(black - 1 / SECOND)).toBe(clunks.length - 1)
})

it("starts with a strike right outside, thunder and all, and has no other in it", () => {
  const strikes = strikesWith([], all.at(-1)!, CONFIG)
  const [first, second] = strikes
  expect(first).toEqual({ step: OUT - before.playFrom!, thunderAfter: 0 })
  expect(nearnessOf(first)).toBe(1)
  const over = OUT - before.playFrom! + parts.indexOf(null)
  expect(second.step).toBeGreaterThan(over + SECOND)
})

it("has the music go on until it is black, and then slam in with the first shout", () => {
  const music = all.map((state) => frenzyOf(world, state))
  const [black, over] = [parts.indexOf("black"), parts.indexOf(null)]
  const calm = frenzyOf(world, before)
  expect(new Set(music.slice(0, black))).toEqual(new Set([calm]))
  expect(new Set(music.slice(black, over))).toEqual(new Set([null]))
  expect(music[over]).toBeGreaterThan(calm! + 0.15)
  expect(CONFIG.power.firstShout).toBe(over)
})
