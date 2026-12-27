import { describe, expect, it } from "vitest"
import { laidOut, nextTo, shownAs } from "@/src/outside/town/session/places"
import { FOUND, LOOT } from "@/src/outside/town/sim/gives"
import { packOf, placeOf, type Place } from "@/src/outside/town/sim/packing"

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
      const { width, height } = shownAs(what)
      expect(width * height).toBe(Math.max(1, FOUND[what].size))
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
    pack: packOf(["flour", "coffee"]).map(placeOf),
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
