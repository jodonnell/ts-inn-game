import { describe, expect, it } from "vitest"
import { interactionsOf } from "@/src/sim/interaction"
import { isStuck } from "@/src/sim/walking"
import { actOf } from "@/src/game/sim/acts"
import {
  BARREL,
  isAtBarrel,
  isInBarrel,
  levelOf,
  waterIn,
} from "@/src/game/sim/barrel"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { nowOf, withWeather } from "@/src/game/sim/weather"
import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { placeOfWork } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, middleOf, roomAt, type Place } from "@/src/sim/world"
import { rainBetween, type Weather } from "@/src/shared/sim/weather"
import { after, atTime, begun, pressing, withAt, withTown } from "./days"

/* The rain barrel by the front door, and its tap in the manager's room. */

const at = placeOfWork(innWorld, "barrel", 0, CONFIG)!
const BESIDE: Place = {
  x: at.x - CONFIG.playerHalfSize - 1,
  y: Math.round(middleOf(at).y),
}
/** With no cobweb left near the tap, which would be swept instead */
const SWEPT = Object.fromEntries(
  (innWorld.rooms["manager-room"].webs ?? []).map(({ id }) => [
    id,
    { backAt: Infinity },
  ]),
)

/** On the next day, once all have had something to drink */
const NOON = (24 + 12) * 60 + 30

/** Past noon in this weather, with the barrel built and so many portions in it. */
const inn = (
  portions = 0,
  what: Parameters<typeof withWeather>[1] = "dry",
  players: readonly string[] = ["ann"],
): WholeState => {
  const state = after(atTime(begun(players), NOON), 1)
  const { barrel: _, ...projects } = state.projects!
  void _
  const left = portions * BARREL.portion
  const town = { barrel: { since: state.step, left } }
  return withAt(
    withTown({ ...withWeather(state, what), projects }, town),
    BESIDE,
  )
}
const water = ({ town }: WholeState) => portionsOf(town!, "water")
const actAt = (state: WholeState) =>
  actOf(innWorld, state, state.players[0], CONFIG)
const later = (state: WholeState, minutes: number): WholeState => ({
  ...state,
  step: state.step + stepsIn(minutes, CONFIG),
})

describe("the barrel", () => {
  it("fills while it rains, by how hard, until it is full", () => {
    const wet = inn(0, "rain")
    expect(stateOf(wet, innWorld)).toBe(wet)
    expect(waterIn(wet)).toBe(0)
    const [from, to] = [nowOf(wet), nowOf(later(wet, 60))]
    const hour = rainBetween(wet.weather!, from, to)
    expect(hour).toBeGreaterThan(0)
    expect(waterIn(later(wet, 60))).toBeCloseTo(hour, 6)
    const full = later(wet, 7 * MINUTES_PER_DAY)
    expect(waterIn(full)).toBe(BARREL.holds * BARREL.portion)
    expect(levelOf(full)).toBe(1)
    const dry = inn(1)
    expect(waterIn(later(dry, 60))).toBe(waterIn(dry))
  })

  it("isn't there before it is built", () => {
    const state = withAt(withWeather(begun(), "rain"), BESIDE)
    expect(isInBarrel(state)).toBe(0)
    expect(levelOf(state)).toBeNull()
    expect(actAt(state)?.kind).not.toBe("takeWater")
    const both = withTown(state, { barrel: { since: state.step, left: 0 } })
    expect(stateOf(both, innWorld)).toBeNull()
  })

  it("is only as it can have become", () => {
    const state = inn(1)
    const { since, left } = state.town!.barrel!
    for (const barrel of [
      { since: since + 1, left },
      { since, left: -1 },
      { since, left: 0.5 },
      { since, left: BARREL.holds * BARREL.portion + 1 },
    ])
      expect(stateOf(withTown(state, { barrel }), innWorld)).toBeNull()
  })
})

describe("its water", () => {
  it("is taken with a press, all whole portions of it, by whoever is there", () => {
    for (const id of ["ann", "bob"]) {
      const state = inn(2.5, "dry", ["ann", "bob"])
      expect(actAt(state)).toEqual({ kind: "takeWater", portions: 2 })
      const taken = after(state, 1, { [id]: pressing })
      expect(water(taken)).toBe(water(state) + 2)
      expect(waterIn(taken)).toBe(0.5 * BARREL.portion)
      expect(stateOf(taken, innWorld)).toBe(taken)
      const again = after(after(taken, 1), 1, { [id]: pressing })
      expect(water(again)).toBe(water(taken))
    }
  })

  it("goes into boxes, as all that the inn drinks", () => {
    const { town } = after(inn(BARREL.holds), 1, { ann: pressing })
    const before = inn().town!
    expect(portionsOf(town!, "water")).toBe(
      portionsOf(before, "water") + BARREL.holds,
    )
    expect(portionsOf(town!)).toBe(portionsOf(before))
  })

  it("isn't there twice if both press at once", () => {
    const state = inn(2, "dry", ["ann", "bob"])
    const taken = after(state, 1, { ann: pressing, bob: pressing })
    expect(water(taken)).toBe(water(state) + 2)
  })

  it("is none while there is less than a portion, which one is told", () => {
    const state = { ...inn(0.9), webs: SWEPT }
    expect(actAt(state)).toEqual({ kind: "takeWater", portions: 0 })
    const pressed = after(state, 1, { ann: pressing })
    expect(water(pressed)).toBe(water(state))
    expect(waterIn(pressed)).toBe(waterIn(state))
  })

  it("goes on filling after some was taken in the rain", () => {
    const raining = later(inn(0, "rain"), 5 * 60)
    const all = waterIn(raining)
    expect(all).toBeGreaterThan(BARREL.portion)
    const taken = after(raining, 1, { ann: pressing })
    const got = water(taken) - water(raining)
    const now = later(taken, 60)
    const more = rainBetween(now.weather!, nowOf(raining), nowOf(now))
    // Only what is less than a minute's rain is spilt.
    const kept = all - got * BARREL.portion
    expect(Math.abs(waterIn(now) - kept - more)).toBeLessThan(1)
  })
})

it("lets one sweep a cobweb beside its tap while there is nothing to take", () => {
  const state = inn(0)
  const tile = CONFIG.playerHalfSize
  const steps = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
  const places = steps
    .flatMap((x) =>
      steps.map((y) => ({ x: BESIDE.x + x * tile, y: BESIDE.y + y * tile })),
    )
    .filter(
      (place) =>
        findRoom(innWorld, place) !== undefined &&
        isAtBarrel(innWorld, place, CONFIG) &&
        !isStuck(place, innWorld.rooms[roomAt(innWorld, place)], CONFIG),
    )
    .filter((place) => {
      const there = withAt(state, place)
      return (
        interactionsOf(innWorld, there, there.players[0], CONFIG).hold !== null
      )
    })
  expect(places.length).toBeGreaterThan(0)
  for (const place of places) expect(actAt(withAt(state, place))).toBeNull()
  // And once that is done it says that there is nothing
  expect(actAt({ ...state, webs: SWEPT })).toEqual({
    kind: "takeWater",
    portions: 0,
  })
})

it("gives an inn of four a quarter to a third of what it drinks in a week", () => {
  const DAYS = 7
  const HEADS = 4
  const state = begun()
  let got = 0
  const seeds = 150
  for (let seed = 1; seed <= seeds; seed += 1) {
    const weather: Weather = { seed }
    let left = 0
    // Taken once each morning, from the second week on
    for (let day = DAYS; day < 2 * DAYS; day += 1) {
      const step = stepsIn(day * MINUTES_PER_DAY, CONFIG)
      const town = { ...state.town!, barrel: { since: step, left } }
      const next = { ...state, weather, town }
      const all = waterIn({
        ...next,
        step: step + stepsIn(MINUTES_PER_DAY, CONFIG),
      })
      const portions = Math.floor(all / BARREL.portion)
      got += portions
      left = Math.floor(all - portions * BARREL.portion)
    }
  }
  const share = got / seeds / (DAYS * HEADS)
  expect(share).toBeGreaterThan(1 / 4)
  expect(share).toBeLessThan(1 / 3)
})
