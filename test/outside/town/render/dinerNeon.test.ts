import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { lightDiner, LINES } from "@/src/outside/town/render/dinerNeon"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { createLampMap } from "@/src/outside/town/render/lampMap"
import { createMason } from "@/src/outside/town/render/mason"
import { createShine } from "@/src/outside/town/render/building"
import type { Sign } from "@/src/outside/town/render/signs"
import { planOf } from "@/src/outside/town/sim/map/plans"

const plan = planOf()
const diner = plan.houses.find(({ id }) => id === "diner")!
const front = diner.y + diner.depth
const middle = diner.x + diner.width / 2

const m = createMason()
const lamps: Lamp[] = []
const signs: Sign[] = []
const tools: Tools = {
  ...{ m, shine: createShine(lamps, m.placeOf) },
  sign: (sign) => void signs.push(sign),
}
lightDiner(tools, diner, 1)
const map = createLampMap(plan.size, [diner])
for (const each of map.light(lamps)) void each
/** Of the neon that buzzes, and of that which doesn't */
const lightAt = (x: number, z: number) =>
  map.lightAt(x, z) + map.lightAt(x, z, 1)

describe("the neon of the diner", () => {
  it("falls in one pool before the door, and leaves the lot dark beside it", () => {
    const pool = lightAt(middle, front + 1.8)
    for (const by of [-7, 7])
      expect(lightAt(middle + by, front + 3.5)).toBeLessThan(pool / 5)
    expect(lightAt(middle, front + 7)).toBeLessThan(pool / 5)
  })

  it("goes all along its front and its side, for what is glossy to show it whole", () => {
    for (const { up, channel } of LINES) {
      const seen = lamps.filter(
        (lamp) => lamp.y === up && lamp.channel === channel && !lamp.isUnseen,
      )
      for (let x = diner.x; x < diner.x + diner.width; x += 1)
        expect(seen.some((lamp) => Math.abs(lamp.x - x) < 0.5)).toBe(true)
      for (let z = diner.y; z < front; z += 1)
        expect(seen.some((lamp) => Math.abs(lamp.z - z) < 0.5)).toBe(true)
      // It costs nothing to work out, as none of it lights anything.
      for (const lamp of seen) expect(lamp.reach).toBe(0)
    }
  })

  it("has its name of glass, and not as a painted board", () => {
    expect(signs.length).toBeGreaterThan(1)
    for (const { isBent } of signs) expect(isBent).toBe(true)
  })
})
