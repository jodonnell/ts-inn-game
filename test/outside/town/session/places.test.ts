import { describe, expect, it } from "vitest"
import {
  gridOf,
  laidOut,
  nextTo,
  packed,
  shapeOf,
  type Place,
} from "@/src/outside/town/session/places"
import { FOUND, LOOT, placesIn, takenUp } from "@/src/outside/town/sim/gives"
import type { LootId } from "@/src/outside/town/sim/place"

const cellsOf = ({ x, y, width, height }: Place) =>
  Array.from({ length: width * height }, (_, i) =>
    [x + (i % width), y + Math.floor(i / width)].join(),
  )
const expectApart = (places: readonly Place[]) => {
  const cells = places.flatMap(cellsOf)
  expect(new Set(cells).size).toBe(cells.length)
}

describe("where things lie", () => {
  it("gives each as many cells as it takes places, and at least one", () => {
    for (const what of LOOT) {
      const { width, height } = shapeOf(what)
      expect(width * height).toBe(Math.max(1, FOUND[what].size))
    }
  })

  it("has all that a backpack can hold fit into its cells", () => {
    const packs: LootId[][] = [
      ["tins", "wood", "painting", "money"],
      ["wood", "tins", "metal", "money", "flour"],
      ["money", "fuel", "tins", "trophy", "coffee", "bottle"],
      ["painting", "fuel", "trophy"],
    ]
    for (const most of [placesIn([]), placesIn(["backpack"])])
      for (const pack of packs.filter((each) => takenUp(each) <= most)) {
        const places = packed(pack, most)
        const { columns, rows } = gridOf(most)
        expect(columns * rows).toBe(most)
        expectApart(places)
        for (const { x, y, width, height } of places) {
          expect(x + width).toBeLessThanOrEqual(columns)
          expect(y + height).toBeLessThanOrEqual(rows)
        }
      }
  })

  it("moves nothing that is seen when the next is uncovered, or one is taken", () => {
    const before = laidOut(["shells", "covered", "covered"])
    const next = laidOut(["shells", "painting", "covered"], before)
    expect(next[0]).toEqual(before[0])
    expectApart(next)
    const after = laidOut([null, "painting", "wood"], next)
    expect(after[1]).toEqual(next[1])
    const last = laidOut([null, null, "wood"], after)
    expect(last[2]).toEqual(after[2])
  })
})

describe("what is next to something", () => {
  const places = {
    there: laidOut(["wood", "medicine", null, "tins", "tins", "money"]),
    pack: packed(["flour", "coffee"], placesIn([])),
  }
  const all = { there: [0, 1, 3, 4, 5], pack: [0, 1] }
  const from = (side: "there" | "pack", i: number) => ({ side, i })

  it("is what lies on that side, past empty places", () => {
    expect(nextTo(places, all, from("there", 0), "right")).toEqual(
      from("there", 1),
    )
    expect(nextTo(places, all, from("there", 1), "right")).toEqual(
      from("there", 3),
    )
    const below = nextTo(places, all, from("there", 0), "down")!
    expect(places.there[below.i].y).toBeGreaterThan(places.there[0].y)
    expect(nextTo(places, all, below, "up")).toEqual(from("there", 0))
  })

  it("is in the backpack to the right of all that was found, and back", () => {
    expect(nextTo(places, all, from("there", 3), "right")).toEqual(
      from("pack", 0),
    )
    expect(nextTo(places, all, from("pack", 0), "left")).toEqual(
      from("there", 3),
    )
  })

  it("is nothing where nothing lies", () => {
    expect(nextTo(places, all, from("there", 0), "up")).toBeNull()
    expect(nextTo(places, all, from("pack", 1), "right")).toBeNull()
  })
})
