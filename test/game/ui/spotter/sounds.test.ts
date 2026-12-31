import { describe, expect, it } from "vitest"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { Car } from "@/src/game/sim/spotter/state"
import {
  beatOf,
  carHeard,
  engineAt,
  heardAt,
} from "@/src/game/ui/spotter/sounds"

const TILE = 3200
const ear = { x: 100 * TILE, y: 100 * TILE }

it("is louder the nearer it is, and gone from far away", () => {
  const loud = [0, 10, 30, 90].map(
    (far) => heardAt(ear, { x: ear.x + far * TILE, y: ear.y }).loud,
  )
  expect(loud).toEqual(loud.toSorted((one, other) => other - one))
  expect(loud[0]).toBeCloseTo(1)
  expect(loud[3]).toBeLessThan(0.05)
})

it("comes from the side of the picture that it is on", () => {
  // To the right of the picture is north-east on the map, and up is north-west.
  const by = 12 * TILE
  expect(heardAt(ear, { x: ear.x + by, y: ear.y - by }).side).toBeGreaterThan(
    0.5,
  )
  expect(heardAt(ear, { x: ear.x - by, y: ear.y + by }).side).toBeLessThan(-0.5)
  expect(heardAt(ear, { x: ear.x - by, y: ear.y - by }).side).toBeCloseTo(0)
})

describe("the heart that beats for the slow one", () => {
  const beatAt = (far: number) => beatOf(ear, { x: ear.x + far, y: ear.y })

  it("is only heard with it very close", () => {
    expect(beatOf(ear, null)).toBeNull()
    expect(beatAt(HUNT.slow.felt + 1)).toBeNull()
    expect(beatAt(HUNT.slow.felt - 1)).not.toBeNull()
  })

  it("is louder and faster the closer it is", () => {
    const all = [0.9, 0.5, 0.1].map((by) => beatAt(by * HUNT.slow.felt)!)
    const louds = all.map(({ loud }) => loud)
    const waits = all.map(({ every }) => every)
    expect(louds).toEqual(louds.toSorted((one, other) => one - other))
    expect(waits).toEqual(waits.toSorted((one, other) => other - one))
    expect(louds[0]).toBeGreaterThan(0.1)
  })

  it("leaves time to get away", () => {
    // Seconds until it is there, for who stands still
    const { felt, near, speed } = HUNT.slow
    expect((felt - near) / speed / 20).toBeGreaterThan(4)
  })
})

describe("the car", () => {
  const engine = (far: number) =>
    engineAt(ear, { x: ear.x + far, y: ear.y }).loud

  it("is heard from where it comes on, louder and louder, and not all over the town", () => {
    const { tells, sees } = HUNT.car
    const all = [tells * 1.6, tells, sees.far, 0].map(engine)
    expect(all).toEqual(all.toSorted((one, other) => one - other))
    expect(all[0]).toBe(0)
    expect(all[1]).toBeGreaterThan(0.1)
    expect(all[2]).toBeGreaterThan(2 * all[1])
  })

  it("brakes with a sound, and its doors are heard as they get out and in", () => {
    const at = { x: 0, y: 0 }
    const drives: Car = { ...at, way: 0, from: at, to: at, came: 1 }
    const stops = { since: 5, at, aim: 0 }
    const stands: Car = { ...drives, stops }
    const isOut: Car = { ...drives, stops: { ...stops, out: 25, saw: 25 } }
    const leaves: Car = { ...drives, leaves: 90 }
    const all = [null, drives, drives, stands, stands, isOut, isOut, leaves]
    const heard = all.slice(1).map((car, i) => carHeard(all[i], car))
    expect(heard).toEqual([null, null, "brakes", null, "doors", null, "doors"])
    // Nobody ever got out.
    expect(carHeard(stands, leaves)).toBeNull()
  })
})
