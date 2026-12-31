import { describe, expect, it } from "vitest"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { beatOf, heardAt } from "@/src/game/ui/spotter/sounds"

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
