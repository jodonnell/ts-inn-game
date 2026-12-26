import { expect, it } from "vitest"
import type { Point, Rect } from "@/src/sim/world"
import { TILE } from "@/src/sim/town/place"
import { TOWN } from "@/src/sim/town/theMap"
import { YARD } from "@/src/sim/yard/numbers"

/* What has to be so of whichever map of the town is used: see docs/town-plan.md. */

const { size, things, spots, dens, people, home } = TOWN
const [wide, deep] = [size.width / TILE, size.height / TILE]

const isIn = ({ x, y }: Point, area: Rect, around = 0) =>
  x > area.x - around &&
  x < area.x + area.width + around &&
  y > area.y - around &&
  y < area.y + area.height + around
const middleOf = (at: number) => ({
  x: ((at % wide) + 0.5) * TILE,
  y: (Math.floor(at / wide) + 0.5) * TILE,
})

/** The middles of all fields that somebody this large gets to from the inn's door. */
const reachedBy = (radius: number): readonly Point[] => {
  const isFree = Array.from(
    { length: wide * deep },
    (_, at) => !things.some((thing) => isIn(middleOf(at), thing, radius)),
  )
  const fieldOf = ({ x, y }: Point) =>
    Math.floor(y / TILE) * wide + Math.floor(x / TILE)
  const next = [fieldOf(home.starts[0])]
  const seen = new Set(next)
  for (const at of next)
    for (const [by, isEdge] of [
      [1, at % wide === wide - 1],
      [-1, at % wide === 0],
      [wide, false],
      [-wide, false],
    ] as const) {
      const to = at + by
      if (isEdge || !isFree[to] || seen.has(to)) continue
      seen.add(to)
      next.push(to)
    }
  return next.map(middleOf)
}
const walked = reachedBy(YARD.fighter.radius)

it("is made of whole tiles", () => {
  expect([wide, deep].every(Number.isInteger)).toBe(true)
})

it("has every spot where somebody can search it", () => {
  for (const spot of spots)
    expect(
      walked.some((at) => isIn(at, spot, 0.75 * TILE)),
      spot.id,
    ).toBe(true)
})

it("has a way to all who wait, and from every den", () => {
  for (const at of [...Object.values(people), ...dens])
    expect(
      walked.some((to) => Math.hypot(to.x - at.x, to.y - at.y) < TILE),
      JSON.stringify(at),
    ).toBe(true)
})

it("lets the largest enemy out where it is worst", () => {
  const { radius } = YARD.foes.last
  const roomy = reachedBy(radius)
  for (const at of dens.filter(({ danger }) => danger === 4))
    expect(
      roomy.some((to) => Math.hypot(to.x - at.x, to.y - at.y) < TILE),
    ).toBe(true)
})

it("has an id of its own for each spot", () => {
  expect(new Set(spots.map(({ id }) => id)).size).toBe(spots.length)
})

it("has what somebody at the inn needs", () => {
  const always = spots.flatMap((spot) => spot.always ?? [])
  expect(always).toEqual(
    expect.arrayContaining(["medicine", "flour", "trophy"]),
  )
})

it("begins before the inn's door, with nobody near", () => {
  const { door, starts } = home
  expect(starts.length).toBeGreaterThanOrEqual(2)
  for (const start of starts) expect(isIn(start, door)).toBe(false)
  expect(walked.some((at) => isIn(at, door))).toBe(true)
  for (const den of dens)
    expect(Math.hypot(den.x - door.x, den.y - door.y)).toBeGreaterThan(
      10 * TILE,
    )
})
