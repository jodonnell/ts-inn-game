import { describe, expect, it } from "vitest"
import { createRays, RAYS } from "@/src/outside/combat/render/raid/rays"
import { isOpen, type Ground } from "@/src/outside/combat/sim/raid/ground"

const TILE = 3200
const box = (x: number, y: number, width: number, height: number) => ({
  ...{ x: x * TILE, y: y * TILE },
  ...{ width: width * TILE, height: height * TILE },
})
const GROUND: Ground = {
  size: { width: 40 * TILE, height: 40 * TILE },
  things: [
    ...[box(25, 10, 0.5, 9), box(25, 21, 0.5, 9), box(12, 18, 1, 1)],
    ...[box(18, 24, 3, 2), box(20, 12, 1, 1), box(14, 26, 0.3, 0.3)],
  ],
}
const FROM = { x: 20 * TILE, y: 20 * TILE }
const REACH = 16

/** How far one sees along the ray that goes nearest to a place, and how far that is. */
const towards = (
  rays: Float32Array,
  { x, y }: Readonly<{ x: number; y: number }>,
) => {
  const [dx, dy] = [x - FROM.x, y - FROM.y]
  const share = Math.atan2(dy, dx) / (2 * Math.PI)
  const ray = Math.round((share + 1) * RAYS) % RAYS
  return { sees: rays[ray], far: Math.hypot(dx, dy) / TILE }
}

describe("how far one sees all round", () => {
  it("is as far as it gets where nothing stands", () => {
    const rays = createRays().cast(GROUND, FROM, REACH)
    expect(rays).toHaveLength(RAYS)
    expect(towards(rays, { x: 20.4 * TILE, y: 5 * TILE }).sees).toBeLessThan(9)
    expect(towards(rays, { x: 30 * TILE, y: 20 * TILE }).sees).toBe(REACH)
  })

  it("goes a little into what is in the way, so that one sees its face", () => {
    const rays = createRays().cast(GROUND, FROM, REACH)
    // The wall to the east, whose near side is 5 tiles off where one looks past the gap
    const { sees } = towards(rays, { x: 26 * TILE, y: 17.6 * TILE })
    const face = Math.hypot(5, 2)
    expect(sees).toBeGreaterThan(face)
    expect(sees).toBeLessThan(face + 1)
  })

  it("shows a wall whole that one looks along", () => {
    const wall = box(10, 21, 20, 3)
    const ground = { ...GROUND, things: [wall] }
    const rays = createRays().cast(ground, FROM, REACH)
    // Each spot of its face, a hair into it, is seen by all rays around it.
    for (let x = 21; x < 29.5; x += 0.05) {
      const { far } = towards(rays, { x: x * TILE, y: 21.01 * TILE })
      const turn = Math.atan2(1.01, x - 20) / (2 * Math.PI)
      for (const by of [-1, 0, 1, 2])
        expect(rays[Math.floor(turn * RAYS) + by]).toBeGreaterThan(far)
    }
  })

  it("is the same as the rules say", () => {
    const rays = createRays().cast(GROUND, FROM, REACH)
    let checked = 0
    for (let i = 0; i < 900; i += 1) {
      const x = (6 + (i % 30) * 0.97) * TILE
      const y = (6 + Math.floor(i / 30) * 0.97) * TILE
      const { sees, far } = towards(rays, { x, y })
      // Not what is right at an edge, or in what one can't see through
      if (far > REACH || Math.abs(far - sees) < 1) continue
      const edges = [-1, 1].map(
        (by) =>
          towards(rays, {
            x: x + (by * (FROM.y - y)) / 90,
            y: y - (by * (FROM.x - x)) / 90,
          }).sees,
      )
      if (edges.some((each) => Math.abs(each - sees) > 1)) continue
      checked += 1
      expect(isOpen(GROUND, FROM, { x, y })).toBe(far < sees)
    }
    expect(checked).toBeGreaterThan(400)
  })
})
