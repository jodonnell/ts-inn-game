import { describe, expect, it } from "vitest"
import {
  chestDoes,
  inCells,
  isChestChoice,
  putAway,
  roomOfChest,
  type Store,
} from "@/src/outside/town/sim/chest"
import { FOUND, LOOT, OWN_PLACES } from "@/src/outside/town/sim/gives"
import { CHEST, SHELVES } from "@/src/outside/town/sim/numbers"
import {
  isWellPacked,
  packOf,
  whatIn,
  type Pack,
} from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"

/* A chest that all share, and what each has in their backpack. */

const CELLS = CHEST.columns * CHEST.rows
const chestOf = (all: readonly LootId[]): Pack => packOf(all, CHEST)
const NONE = Object.fromEntries(LOOT.map((each) => [each, 0])) as Store["stock"]
const store = (
  chest: readonly LootId[],
  ann: readonly LootId[] = [],
  bob: readonly LootId[] = [],
): Store => ({
  ...{ chest: chestOf(chest), stock: NONE, places: 8 },
  packs: { ann: packOf(ann), bob: packOf(bob) },
})
/** The cell that the first of these lies at. */
const cellOf = (store: Store, what: LootId) => inCells(store).indexOf(what)
/** All that there is, wherever it is. */
const allOf = ({ chest, packs }: Store) =>
  [chest, ...Object.values(packs)].flatMap(whatIn).toSorted()
const isRight = ({ chest, packs, places }: Store) =>
  isWellPacked(chest, CHEST) &&
  Object.values(packs).every((pack) => isWellPacked(pack, places))

describe("the chest", () => {
  it("has 40 cells, and holds as much as fits into them", () => {
    expect(CELLS).toBe(40)
    const soaps = Array.from({ length: CELLS + 3 }, () => "soap" as const)
    expect(chestOf(soaps)).toHaveLength(CELLS)
    expect(isWellPacked(chestOf(soaps), CHEST)).toBe(true)
    const large = Array.from({ length: CELLS }, () => "fuel" as const)
    const many = chestOf(large).length
    expect(many * FOUND.fuel.size).toBeLessThanOrEqual(CELLS)
    expect(many).toBeGreaterThan(5)
  })

  it("has two weapons of a kind, though nobody carries two", () => {
    const one = store(["shotgun"], ["shotgun"], ["shotgun"])
    const two = chestDoes(one, "ann", "drop 0")
    expect(whatIn(two.chest)).toEqual(["shotgun", "shotgun"])
    const refused = chestDoes(one, "ann", `take ${cellOf(one, "shotgun")}`)
    expect(refused).toBe(one)
  })
})

describe("shelves over it", () => {
  const soaps = (many: number) =>
    Array.from({ length: many }, () => "soap" as const)
  /** Full but for its shelves, of which there are so many. */
  const full = (shelves: number, ann: readonly LootId[] = []): Store => ({
    ...{ ...store(soaps(CELLS), ann), shelves },
  })

  it("add whole rows, as many each, and all that lies there stays where it is", () => {
    for (let shelves = 0; shelves <= SHELVES.most; shelves += 1) {
      const { columns, rows } = roomOfChest(shelves)
      expect(columns).toBe(CHEST.columns)
      expect(rows).toBe(CHEST.rows + shelves * SHELVES.rows)
      const cells = inCells(full(shelves))
      expect(cells).toHaveLength(columns * rows)
      expect(cells.slice(0, CELLS)).toEqual(inCells(full(0)))
    }
    expect(roomOfChest()).toEqual(CHEST)
  })

  it("take what the chest has no room for: at once, one by one, or at a cell of one's choice", () => {
    const last = roomOfChest(1).rows - 1
    for (const deed of ["all", "drop 0", `drop 0 1 ${last}`]) {
      const no = full(0, ["comb"])
      expect(chestDoes(no, "ann", deed)).toBe(no)
      const next = chestDoes(full(1, ["comb"]), "ann", deed)
      expect(whatIn(next.packs.ann)).toEqual([])
      expect(cellOf(next, "comb")).toBeGreaterThanOrEqual(CELLS)
      expect(isWellPacked(next.chest, roomOfChest(1))).toBe(true)
      expect(allOf(next)).toEqual(allOf(no))
    }
  })

  it("have their things moved and taken out from the very last cell too", () => {
    const { columns, rows } = roomOfChest(SHELVES.most)
    const before = full(SHELVES.most, ["comb"])
    const put = chestDoes(before, "ann", "drop 0")
    const to = `${columns - 1} ${rows - 1}`
    const moved = chestDoes(
      put,
      "ann",
      `move ${cellOf(put, "comb")} ${to} there`,
    )
    const cell = columns * rows - 1
    expect(cellOf(moved, "comb")).toBe(cell)
    expect(isChestChoice(`take ${cell}`)).toBe(true)
    const taken = chestDoes(moved, "ann", `take ${cell}`)
    expect(whatIn(taken.packs.ann)).toEqual(["comb"])
    const below = chestDoes(moved, "ann", `shove ${cell} down there`)
    expect(below).toBe(moved)
  })
})

describe("what one does at it", () => {
  // The blanket is first in the backpack, as it is larger.
  const first = store(["soap", "wood", "comb"], ["blanket", "wine"])

  it("takes out what lies at a cell, and nothing where there is none", () => {
    const next = chestDoes(first, "ann", `take ${cellOf(first, "comb")}`)
    expect(whatIn(next.packs.ann)).toContain("comb")
    expect(whatIn(next.chest)).not.toContain("comb")
    expect(allOf(next)).toEqual(allOf(first))
    // What lies beside it stays where it was, also for who reaches for it.
    expect(cellOf(next, "wood")).toBe(cellOf(first, "wood"))
    expect(chestDoes(first, "ann", `take ${CELLS - 1}`)).toBe(first)
  })

  it("puts in what one has, at a cell of one's choice or wherever it fits", () => {
    const next = chestDoes(first, "ann", "drop 1")
    expect(whatIn(next.chest)).toContain("wine")
    const there = chestDoes(first, "ann", "drop 0 7 2 turned")
    expect(there.chest).toContainEqual({
      ...{ what: "blanket", x: 7, y: 2, isTurned: true },
    })
    expect(allOf(there)).toEqual(allOf(first))
    // Over something, or half outside
    const { x, y } = first.chest.find(({ what }) => what === "wood")!
    expect(chestDoes(first, "ann", `drop 1 ${x} ${y}`)).toBe(first)
    expect(chestDoes(first, "ann", "drop 0 7 2")).toBe(first)
  })

  it("puts all away at once, but no weapon", () => {
    const armed = store(["soap"], ["wine", "shotgun", "comb"])
    const next = chestDoes(armed, "ann", "all")
    expect(whatIn(next.packs.ann)).toEqual(["shotgun"])
    expect(allOf(next)).toEqual(allOf(armed))
  })

  it("has what has a place of its own put there, however full the chest is", () => {
    const soaps = Array.from({ length: CELLS }, () => "soap" as const)
    const things = ["food", "medicine", "comb"] as const
    const full = store(soaps, things)
    const next = chestDoes(full, "ann", "all")
    expect(next.stock).toEqual({ ...NONE, food: 1, medicine: 1 })
    expect(next.chest).toBe(full.chest)
    // What there is no room for lies where it did.
    expect(next.packs.ann).toEqual(
      full.packs.ann.filter(({ what }) => what === "comb"),
    )
    for (const what of OWN_PLACES)
      for (const deed of ["drop 0", "drop 0 2 1"]) {
        const put = chestDoes(store(soaps, [what]), "ann", deed)
        expect(put.stock).toEqual({ ...NONE, [what]: 1 })
        expect([put.packs.ann, put.chest]).toEqual([[], full.chest])
      }
  })

  it("moves, turns and shoves things in it, as in one's backpack", () => {
    const cell = cellOf(first, "wood")
    const moved = chestDoes(first, "ann", `move ${cell} 4 3 there`)
    expect(moved.chest).toContainEqual({ what: "wood", x: 4, y: 3 })
    const at = cellOf(moved, "wood")
    const shoved = chestDoes(moved, "ann", `shove ${at} right there`)
    expect(shoved.chest).toContainEqual({ what: "wood", x: 5, y: 3 })
    const turned = chestDoes(moved, "ann", `turn ${at} there`)
    expect(turned.chest.find(({ what }) => what === "wood")!.isTurned).toBe(
      true,
    )
    const own = chestDoes(first, "ann", "move 1 3 1")
    expect(own.packs.ann[1]).toEqual({ what: "wine", x: 3, y: 1 })
    expect(own.chest).toBe(first.chest)
  })

  it("leaves all as it is if there is no room", () => {
    const soaps = Array.from({ length: CELLS }, () => "soap" as const)
    const full = store(soaps, ["wine", "painting"])
    expect(chestDoes(full, "ann", "drop 0")).toBe(full)
    expect(chestDoes(full, "ann", "all")).toBe(full)
    const heavy = store(["wood"], ["fuel", "fuel"])
    expect(chestDoes(heavy, "ann", "take 0")).toBe(heavy)
  })
})

it("never gives one thing to two who reach for it", () => {
  const both = store(["soap", "comb"])
  const take = `take ${cellOf(both, "soap")}`
  const next = chestDoes(chestDoes(both, "ann", take), "bob", take)
  expect(whatIn(next.packs.ann)).toEqual(["soap"])
  expect(whatIn(next.packs.bob)).toEqual([])
  expect(whatIn(next.chest)).toEqual(["comb"])
})

it("doubles and loses nothing, whatever two do with it", () => {
  let now = store(
    ["soap", "wood", "painting", "comb", "shotgun"],
    ["wine", "blanket", "shotgun"],
    ["book", "metal"],
  )
  const all = allOf(now)
  const does = ["take", "drop", "move", "turn", "shove"]
  const more = [
    "",
    " 2 1",
    " 5 3 turned",
    " there",
    " 6 2 there",
    " left there",
  ]
  for (let i = 0; i < 4000; i++) {
    const n = (i * 7919) % 101
    const deed = `${does[n % 5]} ${(i * 31) % 40}${more[(i * 13) % 6]}`
    now = chestDoes(now, i % 2 ? "ann" : "bob", i % 97 ? deed : "all")
    if (i % 200 === 0) {
      expect(allOf(now)).toEqual(all)
      expect(isRight(now)).toBe(true)
    }
  }
  expect(allOf(now)).toEqual(all)
})

it("takes in all that has room, and leaves the rest in the backpack where it lay", () => {
  const soaps = Array.from({ length: CELLS - 1 }, () => "soap" as const)
  const pack = packOf(["blanket", "comb"])
  const next = putAway({ chest: chestOf(soaps) }, pack, () => true)
  expect(whatIn(next.chest)).toHaveLength(CELLS)
  expect(next.pack).toEqual(pack.filter(({ what }) => what === "blanket"))
  expect(putAway({ chest: [] }, pack, (what) => what === "comb").pack).toEqual(
    next.pack,
  )
})

it("knows what can be done there from anything else", () => {
  for (const choice of ["take 39", "drop 1 7 4 turned", "move 3 1 2 there"])
    expect(isChestChoice(choice)).toBe(true)
  for (const choice of ["take", "drop -1", "move 1 2", "sell 3", "take 123"])
    expect(isChestChoice(choice)).toBe(false)
})
