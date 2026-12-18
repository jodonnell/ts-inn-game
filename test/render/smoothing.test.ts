import { describe, expect, it } from "vitest"
import { placeBetween } from "@/src/render/smoothing"

const at = (map: string, x: number, y: number) => ({ map, x, y })

describe("where someone is drawn between two states", () => {
  const before = at("hallway", 1000, 2000)
  const now = at("hallway", 1600, 1600)

  it("is as far along their step as the frame is", () => {
    expect(placeBetween(before, now, 0)).toEqual(before)
    expect(placeBetween(before, now, 0.25)).toEqual(at("hallway", 1150, 1900))
    expect(placeBetween(before, now, 1)).toEqual(now)
  })

  it("is at once where they came out, when they changed map", () => {
    const inside = at("room-1", 28800, 25600)
    expect(placeBetween(before, inside, 0)).toEqual(inside)
    expect(placeBetween(before, inside, 0.5)).toEqual(inside)
  })

  it("is where they are now, when they weren't there before", () => {
    expect(placeBetween(undefined, now, 0.5)).toEqual(now)
  })
})
