import { expect, it } from "vitest"
import { heardAt } from "@/src/game/ui/spotter/sounds"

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
