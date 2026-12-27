import { describe, expect, it } from "vitest"
import { HOUSES } from "@/src/outside/town/sim/map/houses"
import { isInPiece, PLACES } from "@/src/outside/town/sim/map/places"
import { VAULTS } from "@/src/outside/town/sim/map/finds"
import { POSTS } from "@/src/outside/town/sim/map/posts"
import { NIGHTS, townOn, wallsOf } from "@/src/outside/town/sim/map/town"
import type { Opening, Piece } from "@/src/outside/town/sim/map/kinds"
import { along, meets } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import { isFree, TILE, walkedFrom, walks } from "./walking"

const { radius, speed } = YARD.fighter
const units = ({ x, y }: Readonly<{ x: number; y: number }>) => ({
  x: Math.round(x * TILE),
  y: Math.round(y * TILE),
})
const nights = Array.from({ length: NIGHTS }, (_, night) => {
  const town = townOn(night, "old")
  const from = town.arena.starts[0]
  return { night, town, from, reach: walkedFrom(town.arena, from, radius) }
})
const first = nights[0]
const overlap = (one: Piece, other: Piece) =>
  one.x < other.x + other.width - 0.001 &&
  other.x < one.x + one.width - 0.001 &&
  one.y < other.y + other.depth - 0.001 &&
  other.y < one.y + one.depth - 0.001

/** The middle of a door, so far out of its house, or into it. */
const before = (house: Piece, { side, at, wide }: Opening, out: number) => {
  const by = at + wide / 2
  return units(
    {
      north: { x: house.x + by, y: house.y - out },
      south: { x: house.x + by, y: house.y + house.depth + out },
      west: { x: house.x - out, y: house.y + by },
      east: { x: house.x + house.width + out, y: house.y + by },
    }[side],
  )
}

describe("the map of the town", () => {
  it("has every place where one can walk to, on every night", () => {
    for (const { night, reach } of nights)
      for (const { id, at } of PLACES)
        expect
          .soft(reach.isReached(units(at)), `${id} on night ${night}`)
          .toBe(true)
  })

  it("has no door that something stands before", () => {
    for (const house of HOUSES)
      for (const door of house.openings) {
        if (door.is === "window") continue
        const [out, into] = [before(house, door, 0.7), before(house, door, -1)]
        const name = `${house.id} ${door.side}`
        expect.soft(first.reach.isReached(out), name).toBe(true)
        if (house.isShut) continue
        // Unless it is shut on that night, one gets straight through.
        const open = nights.filter(
          ({ town }) => meets(out, into, town.arena.things, radius) === null,
        )
        expect.soft(open.length, name).toBeGreaterThan(0)
        for (const { night, town, reach } of nights)
          if (!town.shut.some((bar) => overlap(bar.thing, house)))
            expect.soft(reach.isReached(into), `${name} ${night}`).toBe(true)
      }
  })

  it("has nothing that stands in something else", () => {
    const all = [
      ...first.town.things.filter(({ kind }) => kind !== "boards"),
      ...HOUSES.flatMap((house) =>
        house.isShut ? [{ ...house, kind: house.id }] : [],
      ),
      ...HOUSES.filter(({ isShut }) => !isShut).flatMap((house) =>
        wallsOf(house).map((wall) => ({ ...wall, kind: `${house.id} wall` })),
      ),
    ]
    all.forEach((one, i) => {
      for (const other of all.slice(i + 1)) {
        if (one.kind.endsWith("wall") && other.kind.endsWith("wall")) continue
        expect
          .soft(
            overlap(one, other),
            `${one.kind} ${one.x} ${one.y} in ${other.kind} ${other.x} ${other.y}`,
          )
          .toBe(false)
      }
    })
  })

  it("lets who wanders get home from everywhere, without being stuck", () => {
    const { town, from, reach } = nights[3]
    const all = reach.all()
    const body = YARD.foes.runner.radius
    const some = all.filter((_, i) => i % Math.floor(all.length / 260) === 0)
    const pace = 1000
    for (const at of some) {
      if (!isFree(town.arena, at, body)) continue
      const steps = walks(
        ...([town.arena, at, from] as const),
        (now) => along(wayRound(town.arena, now, from, body), pace),
        ...([body, 1200] as const),
      )
      expect.soft(steps, `from ${at.x / TILE} ${at.y / TILE}`).not.toBeNull()
    }
  })

  it("has nobody begin in a wall, or near the inn's door", () => {
    for (const { town, reach, from, night } of nights)
      for (const post of town.posts) {
        const at = { x: post.x, y: post.y }
        const { radius } = YARD.foes[post.kind]
        const name = `${post.id} on night ${night}`
        expect.soft(isFree(town.arena, at, radius), name).toBe(true)
        expect.soft(reach.isReached(at), name).toBe(true)
        expect
          .soft(Math.hypot(at.x - from.x, at.y - from.y), name)
          .toBeGreaterThan(12 * TILE)
      }
    expect(first.town.posts).toHaveLength(POSTS.length)
  })

  it("has two ways out of the square at least, whichever is shut", () => {
    const { area, at } = PLACES.find(({ id }) => id === "square")!
    const hotel = units(PLACES.find(({ id }) => id === "hotel")!.at)
    const { x, y, width, depth } = area
    const sides: readonly Piece[] = [
      { x: x - 1, y, width: 1, depth },
      { x: x + width, y, width: 1, depth: 6 },
      { x: x + width, y: y + 14, width: 1, depth: depth - 14 },
      { x, y: y - 1, width, depth: 1 },
      { x, y: y + depth, width, depth: 1 },
    ]
    for (const { town, from, night } of nights)
      for (const [i, side] of sides.entries()) {
        const wall = {
          ...units(side),
          ...{ width: side.width * TILE, height: side.depth * TILE },
        }
        const things = [...town.arena.things, wall]
        const reach = walkedFrom({ ...town.arena, things }, units(at), radius)
        const name = `night ${night}, side ${i}`
        expect.soft(reach.isReached(hotel), name).toBe(true)
        expect.soft(reach.isReached(from), name).toBe(true)
      }
  })

  it("can be crossed within two minutes", () => {
    const tilesPerSecond = (speed / TILE) * 20
    for (const { town } of nights)
      for (const { id, at } of PLACES) {
        const reach = walkedFrom(town.arena, units(at), radius)
        for (const other of PLACES) {
          const seconds = reach.farTo(units(other.at)) / tilesPerSecond
          expect.soft(seconds, `${id} to ${other.id}`).toBeLessThan(120)
        }
      }
  })

  it("has things to be found in every place one goes into, within reach", () => {
    for (const { town, reach } of nights)
      for (const find of town.finds)
        expect
          .soft(
            reach.isReached(find.from),
            `${find.in} ${find.x / TILE} ${find.y / TILE}`,
          )
          .toBe(true)
    const found = new Set(first.town.finds.map((find) => find.place))
    for (const house of HOUSES)
      if (!house.isShut) expect(found).toContain(house.id)
  })

  it("says what blocks sight: neither what is low, nor windows", () => {
    const { arena, things } = first.town
    const at = (piece: Piece) => {
      const from = units({ x: piece.x + piece.width / 2, y: piece.y })
      const to = units({
        x: piece.x + piece.width / 2,
        y: piece.y + piece.depth,
      })
      return [from, to] as const
    }
    const fountain = things.find(({ kind }) => kind === "fountain")!
    expect(meets(...at(fountain), arena.things)).not.toBeNull()
    expect(meets(...at(fountain), arena.sight!)).toBeNull()
    const bakery = HOUSES.find(({ id }) => id === "bakery")!
    const front = wallsOf(bakery).filter(({ side }) => side === "south")
    for (const wall of front) {
      const seen = meets(...at(wall), arena.sight!) === null
      expect(seen).toBe(wall.glass === true)
      expect(meets(...at(wall), arena.stops!)).not.toBeNull()
    }
  })

  it("has many things to search, more and better ones further away", () => {
    const { finds } = first.town
    expect(finds.length).toBeGreaterThan(150)
    expect(new Set(finds.map(({ id }) => id)).size).toBe(finds.length)
    // Their ids stay the same every night, for what is known of them to stay right.
    const ids = finds.map(({ id }) => id)
    for (const { town } of nights)
      expect(town.finds.map(({ id }) => id)).toEqual(ids)
    const best = (place: string) =>
      Math.max(
        ...finds.filter((each) => each.place === place).map((f) => f.good),
      )
    expect(best("hotel")).toBeGreaterThan(best("bakery"))
  })

  it("has a few rooms with something really good, and one way in", () => {
    expect(VAULTS.length).toBeGreaterThanOrEqual(3)
    for (const { town, from } of nights)
      for (const { room, door } of VAULTS) {
        const inside = town.finds.filter(({ x, y }) =>
          isInPiece(room, { x: x / TILE, y: y / TILE }),
        )
        expect(inside.length).toBeGreaterThan(1)
        const shut = { ...units(door), width: 0, height: 0 }
        shut.width = door.width * TILE
        shut.height = door.depth * TILE
        const things = [...town.arena.things, shut]
        const reach = walkedFrom({ ...town.arena, things }, from, radius)
        for (const find of inside) {
          expect(find.good).toBeGreaterThanOrEqual(4)
          expect.soft(reach.isReached(find.from), find.id).toBe(false)
        }
      }
  })

  it("is the same town every night, but for what is shut", () => {
    const shut = nights.map(({ town }) => town.shut.map(({ id }) => id).join())
    expect(new Set(shut).size).toBeGreaterThan(4)
    expect(townOn(NIGHTS, "old")).toBe(townOn(0, "old"))
    for (const { town } of nights)
      for (const { either } of town.shut)
        expect(town.shut.filter((bar) => bar.either === either)).toHaveLength(1)
  })
})
