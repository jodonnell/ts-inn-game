import { describe, expect, it } from "vitest"
import { createLampMap, type Lamp } from "@/src/outside/town/render/lampMap"

const lamp = (more: Partial<Lamp> = {}): Lamp => ({
  ...{ x: 10, y: 3, z: 10, color: 0xffffff, power: 1, reach: 6 },
  channel: "steady",
  ...more,
})
/** A wall from north to south, right beside the lamp */
const WALL = { x: 12, y: 0, width: 0.2, depth: 30 }

const made = (lamps: readonly Lamp[], walls = [WALL]) => {
  const map = createLampMap({ width: 30, depth: 30 }, walls)
  for (const each of map.light(lamps)) void each
  return map
}

describe("the light of the lamps", () => {
  it("is brightest beneath one, and none far off", () => {
    const { lightAt } = made([lamp()])
    expect(lightAt(10, 10)).toBeGreaterThan(lightAt(7, 10))
    expect(lightAt(7, 10)).toBeGreaterThan(0)
    expect(lightAt(2, 10)).toBe(0)
  })

  it("doesn't go through walls", () => {
    const { lightAt } = made([lamp()])
    expect(lightAt(9, 10)).toBeGreaterThan(0)
    expect(lightAt(13, 10)).toBe(0)
    expect(made([lamp()], []).lightAt(13, 10)).toBeGreaterThan(0)
  })

  it("keeps lamps that flicker apart from the others", () => {
    const { lightAt } = made([lamp({ channel: "neon" })])
    expect(lightAt(10, 10)).toBe(0)
    expect(lightAt(10, 10, 1)).toBeGreaterThan(0)
  })

  it("has neon seen in a puddle only while it is on", () => {
    const map = made([lamp({ channel: "neon" }), lamp({ x: 22, z: 22 })])
    const seenAt = (at: number) => {
      const { data, width } = map.seen.image
      return data![(at * 4 * width + at * 4) * 4]
    }
    const [neon, steady] = [seenAt(10), seenAt(22)]
    expect(neon).toBeGreaterThan(0)
    map.hideNeon(true)
    expect([seenAt(10), seenAt(22)]).toEqual([0, steady])
    map.hideNeon(false)
    expect([seenAt(10), seenAt(22)]).toEqual([neon, steady])
  })

  it("is worked out anew, without what no longer burns", () => {
    const [stays, goes] = [lamp(), lamp({ x: 22, z: 22 })]
    const map = made([stays, goes])
    const before = map.lightAt(10, 10)
    expect(map.lightAt(22, 22)).toBeGreaterThan(0)
    for (const each of map.light([stays])) void each
    expect(map.lightAt(22, 22)).toBe(0)
    expect(map.lightAt(10, 10)).toBeCloseTo(before)
    // Nor is it seen in a puddle.
    const { data, width } = map.seen.image
    expect(data![(22 * 4 * width + 22 * 4) * 4]).toBe(0)
  })

  it("keeps what is only seen in water when it is worked out anew", () => {
    const seenOnly = lamp({ x: 22, z: 22, reach: 0 })
    const map = made([lamp(), seenOnly])
    const { data, width } = map.seen.image
    const there = (22 * 4 * width + 22 * 4) * 4
    const before = data![there]
    expect(before).toBeGreaterThan(0)
    for (const each of map.light([seenOnly])) void each
    expect(data![there]).toBe(before)
    expect(map.lightAt(22, 22)).toBe(0)
  })
})
