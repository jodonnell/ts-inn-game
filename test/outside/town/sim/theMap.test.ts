import { describe, expect, it } from "vitest"
import type { Point, Rect } from "@/src/shared/sim/places"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE } from "@/src/outside/town/sim/place"
import { mapOf, TOWN } from "@/src/outside/town/sim/theMap"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"

/* What has to be so of whichever map of the town is used: see docs/town-plan.md. */

describe.each([undefined, "old", "refuge"] as const)("the map (%s)", (map) => {
  const { size, things, spots, dens, people, home, cars } = mapOf(map)
  const [wide, deep] = [size.width / TILE, size.height / TILE]

  const isIn = ({ x, y }: Point, area: Rect, around = 0) =>
    x > area.x - around &&
    x < area.x + area.width + around &&
    y > area.y - around &&
    y < area.y + area.height + around
  /** Fields are half a tile wide, as somebody can stand between two tiles too. */
  const FIELD = TILE / 2
  const [across, down] = [wide * 2, deep * 2]
  const middleOf = (at: number) => ({
    x: ((at % across) + 0.5) * FIELD,
    y: (Math.floor(at / across) + 0.5) * FIELD,
  })

  /** The middles of all fields that somebody this large gets to from the inn's door. */
  const reachedBy = (radius: number): readonly Point[] => {
    const isFree = Array.from(
      { length: across * down },
      (_, at) => !things.some((thing) => isIn(middleOf(at), thing, radius)),
    )
    const fieldOf = ({ x, y }: Point) =>
      Math.floor(y / FIELD) * across + Math.floor(x / FIELD)
    const next = [fieldOf(home.starts[0])]
    const seen = new Set(next)
    for (const at of next)
      for (const [by, isEdge] of [
        [1, at % across === across - 1],
        [-1, at % across === 0],
        [across, false],
        [-across, false],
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
        walked.some((at) => isIn(at, spot, NIGHT.reach)),
        spot.id,
      ).toBe(true)
  })

  it("has the filler of every car where somebody can get at it", () => {
    for (const { id, cap } of cars ?? [])
      expect(
        walked.some(
          ({ x, y }) =>
            Math.hypot(x - cap.x, y - cap.y) < 0.8 * NIGHT.siphon.reach,
        ),
        id,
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

  // Those in the diner have no inn to build.
  it.skipIf(map === "refuge")("has what somebody at the inn needs", () => {
    const always = spots.flatMap((spot) => spot.always ?? [])
    expect(always).toEqual(expect.arrayContaining(["flour", "trophy"]))
    const needed = spots.flatMap((spot) => spot.whenNeeded ?? [])
    expect(needed).toEqual(["medicine"])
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
})

it("has a car close to the inn's door", () => {
  const { door } = TOWN.home
  const far = TOWN.cars!.map(({ cap }) =>
    Math.hypot(cap.x - door.x, cap.y - door.y),
  )
  expect(Math.min(...far)).toBeLessThan(14 * TILE)
})
