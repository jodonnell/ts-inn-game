import { describe, expect, it } from "vitest"
import { LOOT, placesIn, takenUp } from "@/src/outside/town/sim/gives"
import {
  cellsIn,
  fitsAt,
  gapFor,
  isWellPacked,
  packOf,
  putAll,
  shapeOf,
  shoved,
  turned,
  whatIn,
  type Packed,
} from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"

const PLACES = placesIn([])
const at = (what: LootId, x: number, y: number, isTurned?: true): Packed => ({
  ...{ what, x, y },
  ...(isTurned && { isTurned }),
})

describe("a backpack", () => {
  it("has as many cells as places, and a thing takes as many as it needs", () => {
    for (const most of [PLACES, placesIn(["backpack"])]) {
      const { columns, rows } = cellsIn(most)
      expect(columns * rows).toBe(most)
    }
    for (const what of LOOT) {
      const { width, height } = shapeOf(what)
      expect(width * height).toBe(takenUp([what]))
      expect(shapeOf(what, true)).toEqual({ width: height, height: width })
    }
  })

  it("has room only where nothing else lies, and not over its edge", () => {
    const pack = [at("wood", 1, 0)]
    expect(fitsAt(pack, PLACES, at("metal", 1, 1))).toBe(true)
    expect(fitsAt(pack, PLACES, at("metal", 0, 0))).toBe(false)
    expect(fitsAt(pack, PLACES, at("metal", 3, 0))).toBe(false)
    expect(fitsAt(pack, PLACES, at("metal", 3, 0, true))).toBe(true)
    expect(fitsAt(pack, PLACES, at("metal", 0, 1, true))).toBe(false)
  })

  it("holds less if it is badly packed", () => {
    const messy = [at("tins", 1, 0), at("money", 2, 1)]
    expect(gapFor(messy, PLACES, "painting")).toBeNull()
    expect(gapFor(packOf(whatIn(messy)), PLACES, "painting")).not.toBeNull()
  })

  it("has something turned where it fits only so", () => {
    const pack = [at("painting", 0, 0), at("tins", 2, 0), at("tins", 2, 1)]
    expect(gapFor(pack, PLACES, "wood")).toEqual(at("wood", 3, 0, true))
  })

  it("takes all at once that its places are enough for, in any order", () => {
    for (const all of [
      ["tins", "wood", "painting", "money"],
      ["money", "flour", "tins", "metal", "wood"],
      ["fuel", "painting"],
    ] as const)
      expect(whatIn(packOf(all)).toSorted()).toEqual([...all].toSorted())
    const { pack, put } = putAll([], PLACES, ["wood", "fuel", "painting"])
    expect(put).toEqual([0, 1])
    expect(isWellPacked(pack, PLACES)).toBe(true)
  })

  it("holds one weapon of a kind", () => {
    expect(gapFor(packOf(["nailer"]), PLACES, "nailer")).toBeNull()
  })
})

describe("what lies in it", () => {
  it("is turned where it lies, or as near as it fits", () => {
    const [one] = turned([at("wood", 1, 0)], PLACES, 0)
    expect(one).toEqual(at("wood", 1, 0, true))
    const [low] = turned([at("wood", 1, 1)], PLACES, 0)
    expect(low).toEqual(at("wood", 1, 0, true))
    expect(turned([one], PLACES, 0)).toEqual([at("wood", 1, 0)])
  })

  it("stays as it is where it can't be turned", () => {
    const full = packOf(["wood", "wood", "wood", "wood"])
    expect(turned(full, PLACES, 0)).toBe(full)
    const square = packOf(["painting"])
    expect(turned(square, PLACES, 0)).toBe(square)
  })

  it("is shoved to where it fits next on that side, past what is in between", () => {
    const pack = [at("tins", 0, 0), at("wood", 1, 0)]
    expect(shoved(pack, PLACES, 0, "right")[0]).toEqual(at("tins", 3, 0))
    expect(shoved(pack, PLACES, 0, "down")[0]).toEqual(at("tins", 0, 1))
    expect(shoved(pack, PLACES, 0, "left")).toBe(pack)
  })
})

it("tells a pack that can't be from one that can", () => {
  expect(isWellPacked([at("wood", 0, 0), at("tins", 1, 0)], PLACES)).toBe(false)
  expect(isWellPacked([at("wood", 3, 0)], PLACES)).toBe(false)
  expect(isWellPacked([at("wood", 0, 0), at("tins", 2, 0)], PLACES)).toBe(true)
})
