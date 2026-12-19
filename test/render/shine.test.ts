import { describe, expect, it } from "vitest"
import { Mesh } from "three"
import { TOPS } from "@/src/render/furniture"
import { createShine } from "@/src/render/shine"
import { innWorld } from "@/src/sim/rooms"

/** What stands in the way of the light from each window, in order. */
const inTheWay = (map: string) => {
  const beams = createShine().inAir(innWorld.maps[map]).getObjectByName("beams")
  const { geometry } = beams as Mesh
  const [low, high] = ["solidLow", "solidHigh"].map((name) =>
    geometry.getAttribute(name),
  )
  const corners = low.count / innWorld.maps[map].windows.length
  return innWorld.maps[map].windows.map((_, i) => {
    const at = i * corners
    return {
      low: [low.getX(at), low.getY(at), low.getZ(at)],
      high: [high.getX(at), high.getY(at), high.getZ(at)],
    }
  })
}

describe("sunlight in the air", () => {
  it("ends at the furniture it falls on", () => {
    const [, overChest, overDesk, atEnd] = inTheWay("hallway")
    // Nothing is in the way of the second, east of the chest.
    expect(overChest.high[1]).toBe(0)
    expect(overDesk.low[0]).toBeCloseTo(15, 0)
    expect(overDesk.high[1]).toBeCloseTo(TOPS.desk)
    expect(atEnd.low[0]).toBeCloseTo(23, 0)
    expect(atEnd.high[1]).toBeCloseTo(TOPS.cabinet)
  })

  it("ends at beds and baths too", () => {
    const [, overBed, overBath] = inTheWay("room-1")
    for (const { low, high } of [overBed, overBath]) {
      expect(high[0]).toBeGreaterThan(low[0])
      expect(high[1]).toBeGreaterThan(0.5)
      expect(high[1]).toBeLessThan(0.7)
    }
  })
})
