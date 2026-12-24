import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { endingStartOf } from "@/src/sim/ending"
import { isFireLow } from "@/src/sim/fire"
import { isBlownIn, stepFirstDay } from "@/src/sim/firstDay"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { isOverlapping, middleOf, roomAt } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_LOBBY } from "../ui/inn"

const STRIKES = stepsIn(CONFIG.firstDay.powerOut - CONFIG.startMinute, CONFIG)
const at = (step: number) => gameWith({ ann: { place: IN_LOBBY } }, { step })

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

describe("the wind", () => {
  const BLOWS = stepsIn(CONFIG.firstDay.wind - CONFIG.startMinute, CONFIG)
  const door = frontDoorOf(innWorld)!.id
  const before = {
    ...at(BLOWS - 1),
    mud: [],
    fire: { fed: CONFIG.firstDay.wind - 1, work: 0 },
  }
  const after = tick(innWorld, before, {})

  it("throws the front door open, once", () => {
    expect(before.doors[door]).toBeFalsy()
    expect(after.doors[door]).toBe(true)
    const shut = { ...after, doors: { ...after.doors, [door]: false } }
    expect(tick(innWorld, shut, {}).doors[door]).toBe(false)
  })

  it("blows mud over the lobby, where it can be got at, and puts the fire out", () => {
    expect(isFireLow(before, CONFIG)).toBe(false)
    expect(isFireLow(after, CONFIG)).toBe(true)
    expect(after.mud.length).toBeGreaterThan(3)
    expect(after.mud.every(isBlownIn)).toBe(true)
    const lobby = roomAt(innWorld, innWorld.desk)
    const { furniture } = innWorld.rooms[lobby]
    for (const [i, patch] of after.mud.entries()) {
      expect(roomAt(innWorld, middleOf(patch))).toBe(lobby)
      const others = [...furniture, ...after.mud.slice(i + 1)]
      expect(others.some((each) => isOverlapping(each, patch))).toBe(false)
    }
  })

  it("leaves a game that can be saved and loaded", () => {
    expect(stateOf(JSON.parse(JSON.stringify(after)), innWorld)).toEqual(after)
  })
})
