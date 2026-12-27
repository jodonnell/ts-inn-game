import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { FOUND, LOOT, takenUp } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { spotBeside } from "@/src/outside/town/sim/searching"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { doing } from "../../combat/sim/yard/play"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
  type Street,
} from "./field"

const press = { ...NO_INPUT, interactPressed: true }
const saying = (choice: string): Inputs => ({ ann: { ...NO_INPUT, choice } })
const here = at(20.5, 11.7)
const beside = withNight(withFighter(street(), here), {
  lies: { first: ["wood", "medicine", "money"], second: ["flour"] },
})
const after = (from: Street, steps: number, inputs: Inputs = {}) =>
  steps === 0 ? from : played(from, steps, inputs).at(-1)!
const longFor = (what: LootId) => NIGHT.uncovers[FOUND[what].rarity]
const open = after(beside, 1, { ann: press })
/** So many of them are uncovered, one after another. */
const uncovered = (from: Street, all: readonly LootId[]) =>
  after(
    from,
    all.reduce((sum, each) => sum + longFor(each), 0),
  )
const shown = ({ night }: Street, spot = "first") =>
  night.uncovered[spot]?.shown ?? 0
const isOpen = ({ night }: Street, id = "ann") =>
  night.searches[id] !== undefined

describe("what one searches", () => {
  it("opens on a press beside it, with all in it covered", () => {
    expect(isOpen(open)).toBe(true)
    expect(shown(open)).toBe(0)
    expect(isOpen(after(beside, 5))).toBe(false)
    const far = withFighter(beside, at(20.5, 14))
    expect(isOpen(after(far, 1, { ann: press }))).toBe(false)
  })

  it("is uncovered one place after another, and what is rare takes longer", () => {
    expect(shown(after(open, longFor("wood") - 2))).toBe(0)
    const one = uncovered(open, ["wood"])
    expect(shown(one)).toBe(1)
    expect(shown(uncovered(one, ["medicine"]))).toBe(2)
    expect(longFor("medicine")).toBeGreaterThan(longFor("money"))
    expect(longFor("painting")).toBeGreaterThan(longFor("medicine"))
  })

  it("gives what one takes, but nothing that is still covered", () => {
    const one = uncovered(open, ["wood"])
    expect(after(one, 1, saying("take 1")).night.packs.ann).toEqual([])
    const { night } = after(one, 1, saying("take 0"))
    expect(night.packs.ann).toEqual(["wood"])
    // The others stay where they were.
    expect(night.lies.first).toEqual([null, "medicine", "money"])
  })

  it("gives all that is uncovered at once", () => {
    const two = uncovered(open, ["wood", "medicine"])
    const { night } = after(two, 1, saying("all"))
    expect(night.packs.ann.toSorted()).toEqual(["medicine", "wood"])
    expect(night.lies.first).toEqual([null, null, "money"])
  })

  it("does nothing for what isn't there", () => {
    const one = uncovered(open, ["wood"])
    for (const what of ["take 9", "take -1", "take x", "drop 0", "gold", ""])
      expect(after(one, 1, saying(what)).night.packs.ann).toEqual([])
  })

  it("stays uncovered once one has left, for the other too", () => {
    const two = withNight(
      withFighter(
        withFighter(street(["ann", "bob"]), here),
        at(21.2, 11.7),
        "bob",
      ),
      { lies: beside.night.lies },
    )
    const one = uncovered(after(two, 1, { ann: press }), ["wood"])
    const left = after(one, 1, { ann: { ...NO_INPUT, moveX: 1 } })
    expect(isOpen(left)).toBe(false)
    const his = after(left, 1, { bob: press })
    expect(isOpen(his, "bob")).toBe(true)
    expect(shown(his)).toBe(1)
    const took = after(his, 1, { bob: { ...NO_INPUT, choice: "take 0" } })
    expect(took.night.packs).toEqual({ ann: [], bob: ["wood"] })
  })
})

describe("the window over it", () => {
  const one = uncovered(open, ["wood"])

  it("closes for who walks, rolls, shoots or has had enough", () => {
    for (const input of [
      { ...NO_INPUT, moveX: 1 } as const,
      doing({ rolls: true }),
      doing({ shoots: true }),
      { ...NO_INPUT, choice: "leave" },
    ])
      expect(isOpen(after(one, 1, { ann: input }))).toBe(false)
  })

  it("stays open for who was still walking as they opened it", () => {
    const walks = { ...NO_INPUT, moveX: 1 } as const
    const opened = after(beside, 1, { ann: { ...press, moveX: 1 } })
    const still = after(opened, 3, { ann: walks })
    expect(isOpen(still)).toBe(true)
    expect(isOpen(after(after(still, 1), 1, { ann: walks }))).toBe(false)
    expect(isOpen(after(still, 30, { ann: walks }))).toBe(false)
  })

  it("closes on a hit, as nothing stands still meanwhile", () => {
    const near = { x: here.x, y: here.y + 2200 }
    const all = played(withFoe(one, near, { way: 3072 }), 200)
    const hit = all.find(({ yard }) => yard.fighters.ann.hurt !== undefined)!
    expect(isOpen(all[0])).toBe(true)
    expect(isOpen(hit)).toBe(false)
  })
})

describe("a backpack", () => {
  const one = uncovered(open, ["wood"])
  const full = withNight(one, { places: FOUND.wood.size + 1 })

  it("has places, of which things take up some", () => {
    expect(new Set(LOOT.map((each) => FOUND[each].size))).toEqual(
      new Set([0, 1, 2, 4]),
    )
    const small = withNight(one, { places: FOUND.wood.size - 1 })
    expect(after(small, 1, saying("take 0")).night.packs.ann).toEqual([])
    expect(after(full, 1, saying("take 0")).night.packs.ann).toEqual(["wood"])
  })

  it("gives back what one would rather leave there", () => {
    const packed = after(full, 1, saying("take 0"))
    const { night } = after(packed, 1, saying("drop 0"))
    expect(night.packs.ann).toEqual([])
    expect(night.lies.first).toEqual(["wood", "medicine", "money"])
  })

  it("has the best of what fits, if one takes all", () => {
    const all = uncovered(withNight(open, { places: 2 }), [
      "wood",
      "medicine",
      "money",
    ])
    const { night } = after(all, 1, saying("all"))
    expect(night.packs.ann.toSorted()).toEqual(["medicine", "money"])
    expect(takenUp(night.packs.ann)).toBe(2)
    expect(night.lies.first).toEqual(["wood", null, null])
  })
})

describe("what lies in the street", () => {
  const nights = Array.from(
    { length: 40 },
    (_, seed) => street(["ann"], TOWN, seed).night.lies,
  )
  it("is drawn anew each night, but for what is always there", () => {
    const texts = nights.map((each) => JSON.stringify(each))
    expect(new Set(texts).size).toBe(nights.length)
    for (const { id, always } of TOWN.spots)
      if (always) for (const lies of nights) expect(lies[id]).toContain(always)
  })

  it("is of every kind, sooner or later, but for what comes out of a pump", () => {
    const all = nights.flatMap((lies) => Object.values(lies).flat())
    expect(new Set(all)).toEqual(
      new Set(LOOT.filter((each) => each !== "fuel")),
    )
  })
})

it("lets nobody search through a wall", () => {
  const [spot] = FIELD.spots
  const { x, width } = spot
  const wall = {
    ...{ kind: "wall", x: x - TILE, width: width + 2 * TILE },
    ...{ y: spot.y + spot.height + TILE / 8, height: TILE / 8 },
  }
  const { yard, night } = withFighter(street(), {
    ...{ x: x + width / 2, y: spot.y + spot.height + 0.7 * TILE },
  })
  const { ann } = yard.fighters
  // It stands among the things as well.
  const things = [{ ...spot, kind: "crate" }]
  expect(spotBeside({ ...FIELD, things }, night, ann)).toBe(spot)
  const walled = { ...FIELD, things: [...things, wall] }
  expect(spotBeside(walled, night, ann)).not.toBe(spot)
})
