import { describe, expect, it } from "vitest"
import { createShine, type Tools } from "@/src/outside/town/render/building"
import { dressDiner } from "@/src/outside/town/render/dinerWalls"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { createMason } from "@/src/outside/town/render/mason"
import { CUT } from "@/src/outside/town/render/material"
import { planOf } from "@/src/outside/town/sim/map/plans"

const diner = planOf().houses.find(({ id }) => id === "diner")!
const part = 7
const m = createMason()
const lamps: Lamp[] = []
const signs: number[] = []
const tools: Tools = {
  ...{ m, shine: createShine(lamps, m.placeOf) },
  sign: (_sign, at) => void signs.push(m.placeOf(at)[1]),
}
dressDiner(tools, diner, part)
const { position, kind } = m.finish()!.attributes
const corners = Array.from({ length: position.count }, (_, i) => ({
  ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
  part: kind.getZ(i),
}))
const [right, front] = [diner.x + diner.width, diner.y + diner.depth]

describe("the walls of the diner", () => {
  it("have nothing on them that one would walk into", () => {
    for (const { x, z } of corners) {
      expect(Math.max(x - right, z - front)).toBeLessThan(0.32)
      expect(Math.max(x - right, z - front)).toBeGreaterThan(-0.11)
    }
  })

  it("leave the door open", () => {
    const door = diner.openings.find(
      ({ side, is }) => side === "south" && is === "door",
    )!
    const [from, to] = [diner.x + door.at, diner.x + door.at + door.wide]
    for (const { x, y, z } of corners)
      if (z > front - 0.05 && x > from + 0.12 && x < to - 0.12)
        expect(y).toBeGreaterThan(2)
  })

  it("go away with the roof above where they are cut, and stay below", () => {
    for (const { y, part: own } of corners)
      if (Math.abs(y - CUT) > 0.01) expect(own).toBe(y > CUT ? part : 0)
  })

  it("have something on every tile of them, and in every window", () => {
    for (let at = 0; at < diner.width; at += 1)
      expect(
        corners.filter(
          ({ x, z }) =>
            z > front - 0.05 && x >= diner.x + at && x < diner.x + at + 1,
        ).length,
      ).toBeGreaterThan(40)
    for (const { side, at, wide, is } of diner.openings) {
      if (is !== "window" || side === "north" || side === "west") continue
      const inside = corners.filter(({ x, y, z }) => {
        const along = side === "south" ? x - diner.x : z - diner.y
        const isOn = side === "south" ? z > front - 0.05 : x > right - 0.05
        return (
          isOn &&
          y > 0.5 &&
          y < 1.9 &&
          along > at + 0.2 &&
          along < at + wide - 0.2
        )
      })
      expect(inside.length).toBeGreaterThan(40)
    }
  })
})
