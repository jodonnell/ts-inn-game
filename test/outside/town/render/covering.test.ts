import { describe, expect, it } from "vitest"
import { coversOf } from "@/src/outside/town/render/covering"
import type { House } from "@/src/outside/town/sim/map/kinds"

/* Which walls and roofs are in the way of the camera, which looks from the south-east. */

const house: House = {
  ...{ x: 20, y: 20, width: 10, depth: 8, id: "diner", openings: [] },
}
const high = { ground: 2.6, top: 3 }
const covers = (each: House, own: { x: number; z: number }) =>
  coversOf(each, high, { own, foes: [] })

describe("what of a house is in the way", () => {
  it("is its roof and its near walls for who is in it", () => {
    expect(covers(house, { x: 25, z: 24 })).toEqual({ near: true, far: false })
  })

  it("is all of it for who is right behind it, and nothing for who is before it", () => {
    expect(covers(house, { x: 19.5, z: 19.5 })).toEqual({
      near: true,
      far: true,
    })
    expect(covers(house, { x: 25, z: 30 })).toEqual({ near: false, far: false })
  })

  it("is a roof on posts for all who are near it, on whichever side", () => {
    const roof: House = { ...house, isRoof: true }
    expect(covers(roof, { x: 25, z: 30 }).near).toBe(true)
    expect(covers(roof, { x: 32, z: 24 }).near).toBe(true)
    expect(covers(roof, { x: 25, z: 45 }).near).toBe(false)
  })
})
