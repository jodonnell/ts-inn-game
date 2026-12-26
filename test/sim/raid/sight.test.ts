import { describe, expect, it } from "vitest"
import type { Rect } from "@/src/sim/world"
import { TURN } from "@/src/sim/yard/geometry"
import { isSeen, lookOf, NEVER_STILL, type Ground } from "@/src/sim/raid/sight"

const TILE = 3200
const tiles = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const box = (x: number, y: number, width: number, height: number): Rect => ({
  ...tiles(x, y),
  ...{ width: width * TILE, height: height * TILE },
})
const EAST = 0
const WEST = TURN / 2

const groundWith = (more: Partial<Ground> = {}): Ground => ({
  size: { width: 60 * TILE, height: 60 * TILE },
  ...{ things: [], ...more },
})
/** Somebody in the middle, who looks east. */
const eyes = { ...tiles(30, 30), aim: EAST }
const usual = lookOf(NEVER_STILL, 0)

describe("what one sees", () => {
  it("is what is before one, and not what is behind", () => {
    const ground = groundWith()
    expect(isSeen(ground, eyes, usual, tiles(36, 30))).toBe(true)
    expect(isSeen(ground, eyes, usual, tiles(24, 30))).toBe(false)
    expect(isSeen(ground, { ...eyes, aim: WEST }, usual, tiles(24, 30))).toBe(
      true,
    )
  })

  it("is all that is right beside one, also behind", () => {
    expect(isSeen(groundWith(), eyes, usual, tiles(29, 30))).toBe(true)
  })

  it("ends where it is too far", () => {
    const far = usual.far / TILE
    expect(isSeen(groundWith(), eyes, usual, tiles(30 + far - 1, 30))).toBe(
      true,
    )
    expect(isSeen(groundWith(), eyes, usual, tiles(30 + far + 1, 30))).toBe(
      false,
    )
  })

  it("isn't what is behind a wall, but what is behind a low thing", () => {
    const wall = { kind: "wall", ...box(33, 25, 0.5, 10) }
    const at = tiles(36, 30)
    expect(isSeen(groundWith({ things: [wall] }), eyes, usual, at)).toBe(false)
    const low = { ...wall, low: true as const }
    expect(isSeen(groundWith({ things: [low] }), eyes, usual, at)).toBe(true)
  })

  it("is a slice through a doorway", () => {
    const things = [
      { kind: "wall", ...box(33, 20, 0.5, 9.5) },
      { kind: "wall", ...box(33, 30.5, 0.5, 9.5) },
    ]
    const ground = groundWith({ things })
    expect(isSeen(ground, eyes, usual, tiles(37, 30))).toBe(true)
    expect(isSeen(ground, eyes, usual, tiles(37, 33))).toBe(false)
  })

  it("is all of the house one is in, but not what is outside behind one", () => {
    const area = box(25, 25, 10, 10)
    const inside = groundWith({ buildings: [{ area }] })
    expect(isSeen(inside, eyes, usual, tiles(26, 30))).toBe(true)
    expect(isSeen(inside, eyes, usual, tiles(24, 30))).toBe(false)
  })

  it("reaches further and is narrower for who stands still a while", () => {
    const careful = lookOf(0, 1000)
    expect(careful.far).toBeGreaterThan(usual.far)
    expect(careful.half).toBeLessThan(usual.half)
    // Little by little
    const soon = lookOf(0, 12)
    expect(soon.far).toBeGreaterThan(usual.far)
    expect(soon.far).toBeLessThan(careful.far)
  })
})
