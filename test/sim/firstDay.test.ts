import { expect, it } from "vitest"
import {
  minutesAt,
  MINUTES_PER_DAY,
  playStepAt,
  stepsIn,
} from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { endingStartOf } from "@/src/sim/ending"
import { stepFirstDay } from "@/src/sim/firstDay"
import { isRunning } from "@/src/sim/laundry"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { tick } from "@/src/sim/tick"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_LOBBY } from "../ui/inn"
import { NOBODY_COMES } from "./saturday"

const STRIKES = stepsIn(CONFIG.firstDay.powerOut - CONFIG.startMinute, CONFIG)
/** With nothing else going wrong, and nobody new to come before it does */
const at = (step: number) =>
  gameWith({ ann: { place: IN_LOBBY } }, { step, ...NOBODY_COMES })

it("puts the power out once, in the afternoon", () => {
  const before = tick(innWorld, at(STRIKES - 2), {})
  expect(isPowerOut(before)).toBe(false)
  expect(isPowerOut(tick(innWorld, before, {}))).toBe(true)
  // Mended, it stays on.
  const mended = { ...at(STRIKES + 1), power: { back: STRIKES + 1 } }
  expect(isPowerOut(tick(innWorld, mended, {}))).toBe(false)
})

it("counts from when play began, not from the opening scene", () => {
  const late = { ...at(STRIKES), playFrom: 300 }
  expect(isPowerOut(stepFirstDay(innWorld, late, CONFIG))).toBe(false)
  const then = { ...late, step: STRIKES + 300 }
  expect(isPowerOut(stepFirstDay(innWorld, then, CONFIG))).toBe(true)
})

it("leaves the days after it alone", () => {
  const nextDay = at(STRIKES + stepsIn(MINUTES_PER_DAY, CONFIG))
  expect(stepFirstDay(innWorld, nextDay, CONFIG)).toBe(nextDay)
})

it("has the power back by itself as the day ends, if nobody has seen to it", () => {
  const ends = endingStartOf("headlights")
  const dark = cutPower(at(ends - 2))
  const before = tick(innWorld, dark, {})
  expect(isPowerOut(before)).toBe(true)
  expect(isPowerOut(tick(innWorld, before, {}))).toBe(false)
})

it("has a washer go on then for as long as it still had to run as the power went out", () => {
  const ends = endingStartOf("headlights")
  const from = at(ends - 10 * CONFIG.stepsPerSecond)
  const now = Math.floor(minutesAt(playStepAt(from), CONFIG))
  const load = { sheets: 1, towels: 0, until: now + 5 }
  const washing = { ...from, laundry: { ...from.laundry, washer: load } }
  // It has gone out just now, and is out for longer than that takes.
  const dark = { ...cutPower(washing), step: ends - 1 }
  const back = tick(innWorld, dark, {})
  expect(isPowerOut(back)).toBe(false)
  expect(isRunning(dark, "washer", CONFIG)).toBe(true)
  expect(isRunning(back, "washer", CONFIG)).toBe(true)
})
