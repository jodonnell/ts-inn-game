import { describe, expect, it } from "vitest"
import type { Heard } from "@/src/outside/combat/sim/raid/hearing"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import {
  marksIn,
  MOST_MARKS,
  panOf,
  placeOfMark,
  signOf,
} from "@/src/outside/combat/ui/raid/signs"
import { runner, TILE } from "../../sim/yard/play"

const heard = (id: string, loud = 0.5): Heard => ({
  ...{ id, loud, sound: "wheels", slot: 0, says: 0 },
  at: { x: 0, y: 0 },
})

describe("the marks for what one hears", () => {
  it("are only for those who aren't seen", () => {
    const all = [heard("a"), heard("b")]
    expect(marksIn(all, (id) => id === "a").map(({ id }) => id)).toEqual(["b"])
  })

  it("are few, and for the loudest", () => {
    const all = Array.from({ length: 20 }, (_, i) => heard(`${i}`, 1 - i / 20))
    const marks = marksIn(all, () => false)
    expect(marks).toEqual(all.slice(0, MOST_MARKS))
  })

  it("are on the side that it comes from, and don't tell how far it is", () => {
    const own = { x: 10, y: 0, z: 10 }
    const near = placeOfMark(own, { x: 14 * TILE, y: 10 * TILE })
    const far = placeOfMark(own, { x: 19 * TILE, y: 10 * TILE })
    expect(near).toEqual(far)
    expect(near.x).toBeGreaterThan(own.x + 1)
    expect(near.z).toBeCloseTo(own.z)
  })

  it("sound from their side of the window", () => {
    const own = { x: 10 * TILE, y: 10 * TILE }
    // The right of the window is north-east.
    const right = { x: 14 * TILE, y: 6 * TILE }
    const left = { x: 6 * TILE, y: 14 * TILE }
    expect(panOf(own, right)).toBeGreaterThan(0.4)
    expect(panOf(own, left)).toBeLessThan(-0.4)
    expect(Math.abs(panOf(own, own))).toBe(0)
  })
})

describe("the sign over who is about", () => {
  const sign = (mood: Mood, now = 5) => {
    const mind = { ...mindAt({ x: 0, y: 0, wanders: 0 }, 0), mood }
    return signOf(runner(0, 0, { mind }), now)
  }
  it("says what they are at", () => {
    const signs = (["dozes", "wanders", "listens", "chases"] as const).map(
      (mood) => sign(mood),
    )
    expect(new Set(signs).size).toBe(4)
    expect(sign("wanders")).toBeNull()
    expect(sign("looks")).toBe(sign("listens"))
  })

  it("is gone soon once they are after somebody", () => {
    expect(sign("chases", 1000)).toBeNull()
  })
})
