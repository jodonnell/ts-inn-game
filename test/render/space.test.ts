import { describe, expect, it } from "vitest"
import { toSpace } from "@/src/shared/render/space"
import { CONFIG } from "@/src/sim/config"

const { unitsPerTile } = CONFIG

describe("a spot on the map in 3D", () => {
  it("is a tile to a unit: x east, z south and y up", () => {
    const spot = { x: 3 * unitsPerTile, y: 7.5 * unitsPerTile }
    expect(toSpace(spot)).toEqual({ x: 3, y: 0, z: 7.5 })
    expect(toSpace(spot, 2)).toEqual({ x: 3, y: 2, z: 7.5 })
  })

  it("goes by the config it is given", () => {
    const config = { ...CONFIG, unitsPerTile: 10 }
    expect(toSpace({ x: 20, y: 5 }, 0, config)).toEqual({ x: 2, y: 0, z: 0.5 })
  })
})
