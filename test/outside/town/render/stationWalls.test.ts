import { describe, expect, it } from "vitest"
import { createShine, type Tools } from "@/src/outside/town/render/building"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { createMason } from "@/src/outside/town/render/mason"
import { CUT } from "@/src/outside/town/render/material"
import { dressStation } from "@/src/outside/town/render/stationWalls"
import { planOf } from "@/src/outside/town/sim/map/plans"

const station = planOf().houses.find(({ id }) => id === "gasStation")!
const part = 7
const m = createMason()
const lamps: Lamp[] = []
const tools: Tools = {
  ...{ m, shine: createShine(lamps, m.placeOf), sign: () => {} },
}
dressStation(tools, station, part)
const { position, kind } = m.finish()!.attributes
const corners = Array.from({ length: position.count }, (_, i) => ({
  ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
  part: kind.getZ(i),
}))
const [right, front] = [station.x + station.width, station.y + station.depth]

describe("the walls of the station", () => {
  it("have nothing on them that one would walk into", () => {
    for (const { x, y, z } of corners) {
      const out = Math.max(x - right, z - front)
      // Over their heads something may stand out further.
      expect(out).toBeLessThan(y > 1.9 ? 0.6 : 0.36)
      expect(out).toBeGreaterThan(-0.11)
    }
  })

  it("leave the doors open", () => {
    const doors = station.openings.filter(
      ({ side, is }) => side === "south" && is === "door",
    )
    expect(doors.length).toBe(2)
    for (const { at, wide } of doors)
      for (const { x, y, z } of corners)
        if (
          z > front - 0.05 &&
          x > station.x + at + 0.15 &&
          x < station.x + at + wide - 0.15
        )
          expect(y).toBeGreaterThan(1.9)
  })

  it("go away with the roof above where they are cut, and stay below", () => {
    for (const { y, part: own } of corners)
      if (Math.abs(y - CUT) > 0.01) expect(own).toBe(y > CUT ? part : 0)
  })

  it("have something on every tile of them, and goods in every window", () => {
    for (let at = 0; at < station.width; at += 1)
      expect(
        corners.filter(
          ({ x, z }) =>
            z > front - 0.05 && x >= station.x + at && x < station.x + at + 1,
        ).length,
        `at ${at}`,
      ).toBeGreaterThan(40)
    for (const { side, at, wide, is } of station.openings) {
      if (is !== "window") continue
      const inside = corners.filter(({ x, y, z }) => {
        const along = side === "south" ? x - station.x : z - station.y
        const isOn = side === "south" ? z > front - 0.05 : x > right - 0.05
        return (
          isOn &&
          y > 0.5 &&
          y < 1.9 &&
          along > at + 0.2 &&
          along < at + wide - 0.2
        )
      })
      expect(inside.length).toBeGreaterThan(100)
    }
  })
})
