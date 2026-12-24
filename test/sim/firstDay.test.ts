import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import {
  minutesAt,
  MINUTES_PER_DAY,
  playStepAt,
  stepsIn,
} from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { endingStartOf } from "@/src/sim/ending"
import { isFireLow } from "@/src/sim/fire"
import { isBlownIn, stepFirstDay } from "@/src/sim/firstDay"
import { isRunning } from "@/src/sim/laundry"
import { cutPower, isPowerOut } from "@/src/sim/power"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { frontDoorOf } from "@/src/sim/visitor"
import { isOverlapping, middleOf, roomAt, type Place } from "@/src/sim/world"
import { quietInn as innWorld } from "../quietInn"
import { gameWith, IN_LOBBY, IN_ROOM_1 } from "../ui/inn"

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

describe("the wind", () => {
  const { wind, windBy, gustSteps } = CONFIG.firstDay
  const stepAt = (minute: number) =>
    stepsIn(minute - CONFIG.startMinute, CONFIG)
  const door = frontDoorOf(innWorld)!.id
  const lobby = roomAt(innWorld, innWorld.desk)
  const isBlown = (state: GameState) => state.mud.some(isBlownIn)
  /** Ann somewhere at a step, in a clean inn with a good fire. */
  const annIn = (place: Place, step: number): GameState => ({
    ...gameWith({ ann: { place } }, { step }),
    ...{ mud: [], fire: { fed: wind - 1, work: 0 } },
  })
  const play = (start: GameState, steps: number) => {
    const states = [start]
    for (let i = 0; i < steps; i += 1)
      states.push(tick(innWorld, states.at(-1)!, {}))
    return states
  }
  const states = play(annIn(IN_LOBBY, stepAt(wind) - 5), gustSteps + 10)
  const blown = states.findIndex(isBlown)
  const [before, after] = [states[blown - 1], states[blown]]

  it("rises for a moment for who is in the lobby, and throws the front door open", () => {
    const rises = states.findIndex(({ wind }) => wind !== null)
    expect(states[rises].step).toBeGreaterThanOrEqual(stepAt(wind))
    expect(blown - rises).toBe(gustSteps)
    expect(before.doors[door]).toBeFalsy()
    expect(after.doors[door]).toBe(true)
  })

  it("waits for somebody to come into the lobby", () => {
    const start = annIn(IN_ROOM_1, stepAt(wind) - 5)
    const away = play(start, 3 * gustSteps).at(-1)!
    expect(away.wind).toBeNull()
    expect(isBlown(away)).toBe(false)
    const players = away.players.map((ann) => ({ ...ann, place: IN_LOBBY }))
    expect(isBlown(play({ ...away, players }, gustSteps + 2).at(-1)!)).toBe(
      true,
    )
  })

  it("doesn't wait for ever", () => {
    const start = annIn(IN_ROOM_1, stepAt(windBy) - 5)
    expect(isBlown(play(start, gustSteps + 10).at(-1)!)).toBe(true)
  })

  it("comes only once", () => {
    const doors = { ...after.doors, [door]: false }
    const later = play({ ...after, doors, mud: [] }, 3 * gustSteps).at(-1)!
    expect(isBlown(later)).toBe(false)
    expect(later.wind).toEqual(after.wind)
  })

  it("blows mud over the lobby, where it can be got at, and puts the fire out", () => {
    expect(isFireLow(before, CONFIG)).toBe(false)
    expect(isFireLow(after, CONFIG)).toBe(true)
    const mud = after.mud.filter(isBlownIn)
    expect(mud.length).toBeGreaterThan(3)
    const { furniture } = innWorld.rooms[lobby]
    for (const [i, patch] of mud.entries()) {
      expect(roomAt(innWorld, middleOf(patch))).toBe(lobby)
      const others = [...furniture, ...mud.slice(i + 1)]
      expect(others.some((each) => isOverlapping(each, patch))).toBe(false)
    }
  })

  it("can be saved and loaded as it rises, and once it has blown", () => {
    for (const state of [before, after])
      expect(stateOf(JSON.parse(JSON.stringify(state)), innWorld)).toEqual(
        state,
      )
    const tooLate = { ...after, wind: { blows: after.step + gustSteps + 1 } }
    expect(stateOf(tooLate, innWorld)).toBeNull()
  })
})
