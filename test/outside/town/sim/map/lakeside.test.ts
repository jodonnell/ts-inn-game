import { describe, expect, it } from "vitest"
import type { Piece } from "@/src/outside/town/sim/map/kinds"
import {
  FRONT_DOOR as DOOR,
  HIGHWAY as ROAD,
  JETTY_AT,
  LAKESIDE_THINGS,
} from "@/src/outside/town/sim/map/lakeside"
import { isInPiece } from "@/src/outside/town/sim/map/places"
import { townOn } from "@/src/outside/town/sim/map/town"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { TILE, walkedFrom } from "./walking"

describe.each([undefined, "old"] as const)("with the map %s", (map) => {
  const { arena, plan } = townOn(0, map)
  const { solids: WINGS, water: WATER, lakeside } = plan
  const put = (piece: Piece): Piece => ({
    ...piece,
    ...{ x: piece.x + lakeside.x, y: piece.y + lakeside.y },
  })
  const [FRONT_DOOR, HIGHWAY] = [put(DOOR), put(ROAD)]
  const { radius } = YARD.fighter
  const [start] = arena.starts
  const reach = walkedFrom(arena, start, radius)
  const inTiles = reach.all().map(({ x, y }) => ({ x: x / TILE, y: y / TILE }))
  const bottomOf = ({ y, depth }: Piece) => y + depth

  describe("the inn by the lake", () => {
    it("has its players begin before the front door, to the north of it", () => {
      for (const { x, y } of arena.starts) {
        expect(y / TILE).toBeLessThan(FRONT_DOOR.y)
        expect(x / TILE).toBeGreaterThan(FRONT_DOOR.x)
        expect(x / TILE).toBeLessThan(FRONT_DOOR.x + FRONT_DOOR.width)
      }
    })

    it("lets in whoever stops short of its door by half a tile", () => {
      const { x, y, width, depth } = plan.door
      const middle = { x: x + width / 2, y: y + depth / 2 }
      for (const [dx, dy] of [
        [0, -0.5],
        [0.35, -0.35],
        [-0.35, -0.35],
      ])
        expect(
          isInPiece(plan.door, { x: middle.x + dx, y: middle.y + dy }),
        ).toBe(true)
      // And who comes out isn't in it yet.
      for (const at of plan.starts) expect(isInPiece(plan.door, at)).toBe(false)
    })

    it("can't be walked into", () => {
      for (const at of inTiles)
        expect(WINGS.some((wing) => isInPiece(wing, at))).toBe(false)
    })

    it("has a lake behind it, where nobody comes from", () => {
      const [west, east] = [
        Math.min(...WINGS.map(({ x }) => x)),
        Math.max(...WINGS.map(({ x, width }) => x + width)),
      ]
      for (let x = west + 0.5; x < east; x += 1) {
        const above = WINGS.filter(
          (wing) => x >= wing.x && x < wing.x + wing.width,
        )
        if (above.length === 0) continue
        const back = Math.max(...above.map(bottomOf))
        const behind = inTiles.filter(
          (at) => Math.abs(at.x - x) < 0.5 && at.y > back,
        )
        expect(behind, `behind ${x}`).toEqual([])
        expect(
          WATER.some((piece) => x >= piece.x && x < piece.x + piece.width),
        ).toBe(true)
      }
    })

    it("has a jetty that one can walk to the end of", () => {
      const jetty = put(JETTY_AT)
      const on = inTiles.filter((at) => isInPiece(jetty, at))
      expect(Math.max(...on.map(({ y }) => y))).toBeGreaterThan(
        bottomOf(jetty) - 1,
      )
    })

    it("has woods to both sides that one can walk in", () => {
      for (const id of ["westWoods", "eastWoods"]) {
        const { area, at } = plan.places.find((place) => place.id === id)!
        expect(
          inTiles.filter((each) => isInPiece(area, each)).length,
          id,
        ).toBeGreaterThan(20)
        expect(
          inTiles.some((each) => Math.hypot(each.x - at.x, each.y - at.y) < 1),
          id,
        ).toBe(true)
      }
    })

    it("has water that one sees and shoots over", () => {
      for (const piece of WATER) {
        const at = {
          x: Math.round(piece.x * TILE),
          y: Math.round(piece.y * TILE),
        }
        const isThere = (one: { x: number; y: number }) =>
          one.x === at.x && one.y === at.y
        expect(arena.things.some(isThere)).toBe(true)
        expect(arena.stops!.some(isThere)).toBe(false)
        expect(arena.sight!.some(isThere)).toBe(false)
      }
    })
  })

  describe("the highway", () => {
    it("is wider than any street, and goes on past both edges", () => {
      const roads = plan.ground.filter(
        ({ is, width, depth }) =>
          is === "asphalt" && Math.max(width, depth) > 30,
      )
      const wide = ({ width, depth }: Piece) => Math.min(width, depth)
      for (const road of roads)
        if (road.y !== HIGHWAY.y)
          expect(wide(HIGHWAY)).toBeGreaterThan(wide(road))
      expect(HIGHWAY.x).toBe(0)
      expect(HIGHWAY.width).toBe(plan.size.width)
    })

    it("has the town right across it, with three ways into that at least", () => {
      // Where one can walk from its north on, past its edge, side by side, is one way.
      const row = HIGHWAY.y - 6
      const open = Array.from(
        { length: plan.size.width * 2 },
        (_, i) => i / 2,
      ).map((x) => inTiles.some((at) => Math.hypot(at.x - x, at.y - row) < 0.2))
      const ways = open.filter((is, i) => is && !open[i - 1]).length
      expect(ways).toBeGreaterThanOrEqual(3)
    })

    it("is what one comes to first from the inn", () => {
      const inn = plan.places.find(({ id }) => id === "inn")!
      expect(inn.danger).toBe(0)
      expect(inn.area.y).toBeGreaterThanOrEqual(HIGHWAY.y + HIGHWAY.depth)
      expect(plan.door.y).toBeGreaterThan(HIGHWAY.y)
    })
  })

  describe("what stands about the inn", () => {
    it("shows its front to the camera where it has something to sell", () => {
      const machines = LAKESIDE_THINGS.filter(({ kind }) => kind === "machine")
      expect(machines.length).toBeGreaterThan(0)
      for (const { faces } of machines)
        expect(["south", "east"]).toContain(faces)
    })

    it("has somebody's own tent in the woods, and none of a fair", () => {
      const kinds = LAKESIDE_THINGS.map(({ kind }) => kind)
      expect(kinds).toContain("campTent")
      expect(kinds).not.toContain("tent")
    })

    it("is a clearing in the woods: firs right up to the highway, stumps and logs", () => {
      const middle = ROAD.y + ROAD.depth / 2
      const firs = LAKESIDE_THINGS.filter(({ kind }) => kind === "pine")
      const near = firs.filter(
        ({ y }) => Math.abs(y - middle) < ROAD.depth / 2 + 2.5,
      )
      expect(near.filter(({ y }) => y < middle).length).toBeGreaterThan(6)
      expect(near.filter(({ y }) => y > middle).length).toBeGreaterThan(6)
      // None of them on it
      for (const { y, depth } of near)
        expect(y + depth <= ROAD.y || y >= ROAD.y + ROAD.depth).toBe(true)
      const kinds = LAKESIDE_THINGS.map(({ kind }) => kind)
      expect(kinds).toContain("stump")
      expect(kinds).toContain("log")
    })
  })
})
