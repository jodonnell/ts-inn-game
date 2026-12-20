import { describe, expect, it } from "vitest"
import { placeBetween, turnTowards } from "@/src/render/smoothing"

const at = (x: number, y: number) => ({ x, y })

describe("where someone is drawn between two states", () => {
  const before = at(1000, 2000)
  const now = at(1600, 1600)

  it("is as far along their step as the frame is", () => {
    expect(placeBetween(before, now, 0)).toEqual(before)
    expect(placeBetween(before, now, 0.25)).toEqual(at(1150, 1900))
    expect(placeBetween(before, now, 1)).toEqual(now)
  })

  it("is at once where they came out, when they went through a door", () => {
    const inside = at(1000, 5201)
    expect(placeBetween(before, inside, 0)).toEqual(inside)
    expect(placeBetween(before, inside, 0.5)).toEqual(inside)
    // No step is as long as a tile.
    const stepped = at(1000, 5200)
    expect(placeBetween(before, stepped, 0.5)).toEqual(at(1000, 3600))
  })

  it("is where they are now, when they weren't there before", () => {
    expect(placeBetween(undefined, now, 0.5)).toEqual(now)
  })
})

describe("turning to face another way", () => {
  const half = Math.PI / 2

  it("gets there soon, and goes on from there without a jump", () => {
    const soon = turnTowards(0, half, 0.05)
    expect(soon).toBeGreaterThan(0.2)
    expect(soon).toBeLessThan(half - 0.2)
    expect(turnTowards(0, half, 1)).toBe(half)
    expect(turnTowards(0, half, 0)).toBe(0)
  })

  it("is the same in one picture as in several", () => {
    const inTwo = turnTowards(turnTowards(0, half, 0.03), half, 0.04)
    expect(inTwo).toBeCloseTo(turnTowards(0, half, 0.07))
  })

  it("goes the shorter way round", () => {
    const turned = turnTowards(0.9 * Math.PI, -0.9 * Math.PI, 0.05)
    expect(Math.cos(turned)).toBeLessThan(Math.cos(0.9 * Math.PI))
    const same = turnTowards(0.1, 0.1 + 2 * Math.PI, 0.01)
    expect(Math.cos(same - 0.1)).toBeCloseTo(1)
  })
})
