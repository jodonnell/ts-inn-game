import { describe, expect, it } from "vitest"
import {
  along,
  meets,
  meetsCircle,
  slide,
  turned,
  TURN,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"

const size = { width: 100_000, height: 100_000 }
const box = { x: 40_000, y: 40_000, width: 10_000, height: 10_000 }
const RADIUS = 1000

describe("ways, as whole numbers", () => {
  it("lead back to where they point, all the way round", () => {
    for (let way = 0; way < TURN; way += 97) {
      const to = along(way, 1_000_000)
      expect(Number.isInteger(to.x) && Number.isInteger(to.y)).toBe(true)
      expect(Math.abs(turned(way, wayTo({ x: 0, y: 0 }, to)))).toBeLessThan(2)
    }
  })

  it("turn by the short side", () => {
    expect(turned(10, TURN - 10)).toBe(-20)
    expect(turned(TURN - 10, 10)).toBe(20)
  })
})

describe("slide", () => {
  const go = (from: { x: number; y: number }, by: { x: number; y: number }) =>
    slide({ size, things: [box] }, from, by, RADIUS)

  it("stops before what stands in the way, however fast, and goes on along it", () => {
    const from = { x: 30_000, y: 45_000 }
    const to = go(from, { x: 50_000, y: 700 })
    expect(to.x).toBeLessThanOrEqual(box.x - RADIUS)
    expect(to.x).toBeGreaterThan(box.x - RADIUS - 10)
    expect(to.y).toBe(45_700)
  })

  it("stays within the fence", () => {
    expect(go({ x: 5000, y: 5000 }, { x: -90_000, y: -90_000 })).toEqual({
      ...{ x: RADIUS, y: RADIUS },
    })
  })
})

describe("what flies", () => {
  const [from, to] = [
    { x: 30_000, y: 45_000 },
    { x: 50_000, y: 45_000 },
  ]
  it("meets a thing at a share of its way, or never", () => {
    expect(meets(from, to, [box])).toBeCloseTo(0.5)
    expect(meets(from, { x: 39_000, y: 45_000 }, [box])).toBeNull()
    expect(meets(from, { x: 30_000, y: 90_000 }, [box])).toBeNull()
  })

  it("meets somebody where it touches them, also if it flies past in one go", () => {
    const them = { x: 40_000, y: 45_500 }
    expect(meetsCircle(from, to, them, RADIUS)).toBeCloseTo(0.4567, 3)
    expect(meetsCircle(from, to, { x: 40_000, y: 47_000 }, RADIUS)).toBeNull()
    expect(meetsCircle(from, to, { x: 30_100, y: 45_000 }, RADIUS)).toBe(0)
    expect(meetsCircle(from, to, { x: 20_000, y: 45_000 }, RADIUS)).toBeNull()
  })
})
