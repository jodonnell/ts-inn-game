import { describe, expect, it } from "vitest"
import { drawLies } from "@/src/outside/town/sim/drawn"
import {
  isLookedForIn,
  LOOKED_FOR,
  outdoorsFor,
  PARTS,
} from "@/src/outside/town/sim/gives"
import { spotsWithin } from "@/src/outside/town/sim/nearHome"
import type { LootId, Spot, TownMap } from "@/src/outside/town/sim/place"
import { mapOf, TOWN } from "@/src/outside/town/sim/theMap"

/* What lies where: most of it anywhere, and a few small things where one would look for them. */

const NIGHTS = 150
const SMALL = Object.keys(LOOKED_FOR) as readonly LootId[]

/** Where it lies in all of these nights, once for each. */
const foundIn = (map: TownMap): ReadonlyMap<LootId, readonly Spot[]> => {
  const spots = new Map(map.spots.map((spot) => [spot.id, spot]))
  const all = new Map<LootId, Spot[]>()
  for (let seed = 0; seed < NIGHTS; seed++)
    for (const [id, lies] of Object.entries(drawLies(map, seed)))
      for (const what of lies)
        if (what) all.set(what, [...(all.get(what) ?? []), spots.get(id)!])
  return all
}

it("has a comb, soap, a book, a blanket, wine and pots, which the inn keeps, and parts", () => {
  const small = ["blanket", "book", "comb", "pots", "soap", "wine"]
  const all = [...small, ...PARTS].toSorted()
  expect(SMALL.toSorted()).toEqual(all)
})

describe.each([
  { name: "by the road", map: TOWN },
  { name: "in the old town", map: mapOf("old") },
])("small things $name", ({ map }) => {
  const found = foundIn(map)

  it.each(SMALL)("have most %s where one would look for it", (what) => {
    const all = found.get(what) ?? []
    const right = all.filter((spot) => isLookedForIn(map, spot, what))
    expect(right.length).toBeGreaterThan(all.length / 2)
    // Some lie elsewhere, but one can't count on that. Parts never do.
    const isPart = PARTS.some((each) => each === what)
    expect(right.length < all.length).toBe(!isPart)
    // Whoever knows where to look finds one on most nights.
    expect(right.length).toBeGreaterThan(NIGHTS)
  })

  it("leave most of what lies there to all else", () => {
    const many = (of: readonly LootId[]) =>
      of.reduce((sum, each) => sum + (found.get(each)?.length ?? 0), 0)
    expect(many(SMALL)).toBeLessThan(many([...found.keys()]) / 4)
  })
})

it("has one burner, in a place of its own that never changes", () => {
  for (const map of [TOWN, mapOf("old")]) {
    const kept = map.spots.filter(({ always }) => always === "burner")
    expect(kept).toHaveLength(1)
    const lies = foundIn(map).get("burner")!
    expect(new Set(lies.map(({ id }) => id))).toEqual(new Set([kept[0].id]))
    // Once it is at the inn there is none any more.
    const later = Object.values(drawLies(map, 1, ["burner"])).flat()
    expect(later).not.toContain("burner")
  }
})

it.each(PARTS)("has no %s once that is of no use", (part) => {
  for (const map of [TOWN, mapOf("old")])
    for (let seed = 0; seed < NIGHTS; seed++) {
      const lies = Object.values(drawLies(map, seed, [part])).flat()
      expect(lies).not.toContain(part)
    }
})

it("has batteries by the road where cars were left, and seals only beyond them", () => {
  const partsWith = (what: LootId) =>
    TOWN.spots.filter((spot) => isLookedForIn(TOWN, spot, what))
  const [batteries, seals] = PARTS.map(partsWith)
  // One needs a filter for the mask to get to those, as there are no surges before that.
  const near = spotsWithin(TOWN, outdoorsFor([]))
  expect(near.some((spot) => batteries.includes(spot))).toBe(true)
  expect(near.some((spot) => seals.includes(spot))).toBe(false)
  const later = spotsWithin(TOWN, outdoorsFor(["filter"]))
  expect(later.some((spot) => seals.includes(spot))).toBe(true)
})

it("has pots where somebody cooked", () => {
  const [oven, shop] = ["oven", "shopCounter"].map((kind) =>
    TOWN.spots.find((each) => each.id.startsWith(kind))!,
  )
  expect(isLookedForIn(TOWN, oven, "pots")).toBe(true)
  expect(isLookedForIn(TOWN, shop, "pots")).toBe(false)
})

it("has soap and combs in the shop, and wine in the diner", () => {
  const spot = (id: string) =>
    TOWN.spots.find((each) => each.id.startsWith(id))!
  expect(isLookedForIn(TOWN, spot("shopCounter"), "soap")).toBe(true)
  expect(isLookedForIn(TOWN, spot("shopCounter"), "comb")).toBe(true)
  expect(isLookedForIn(TOWN, spot("lunchCounter"), "wine")).toBe(true)
  for (const each of ["dumpster", "jukebox", "oven"])
    expect(isLookedForIn(TOWN, spot(each), "wine")).toBe(false)
  expect(isLookedForIn(TOWN, spot("lunchCounter"), "comb")).toBe(false)
})
