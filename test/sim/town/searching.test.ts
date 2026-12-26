import { describe, expect, it } from "vitest"
import { FOUND } from "@/src/sim/town/gives"
import { NIGHT } from "@/src/sim/town/numbers"
import { TOWN } from "@/src/sim/town/theMap"
import { doing } from "../yard/play"
import { at, played, street, withFighter, withNight } from "./field"

const holding = { ann: doing({}, { interactHeld: true }) }
const beside = withNight(withFighter(street(), at(20.5, 11.7)), {
  lies: { first: ["medicine", "wood"], second: ["flour"] },
})

describe("searching", () => {
  it("takes a while of holding E, and then all of it is in the backpack", () => {
    const all = played(beside, NIGHT.searches, holding)
    expect(all.at(-2)!.night.packs.ann).toEqual([])
    const { night } = all.at(-1)!
    expect(night.packs.ann.toSorted()).toEqual(["medicine", "wood"])
    expect(night.lies.first).toBeUndefined()
    expect(night.searched).toContain("first")
    expect(night.lies.second).toEqual(["flour"])
  })

  it("tells who searched what they have found", () => {
    const { night } = played(beside, NIGHT.searches, holding).at(-1)!
    expect(night.found.ann.what.toSorted()).toEqual(["medicine", "wood"])
  })

  it("begins anew for who lets go, walks or shoots", () => {
    for (const other of [
      doing(),
      doing({}, { interactHeld: true, moveX: 1 }),
      doing({ shoots: true }, { interactHeld: true }),
    ]) {
      const all = played(beside, NIGHT.searches, (_, step) =>
        step === 20 ? { ann: other } : holding,
      )
      expect(all.at(-1)!.night.packs.ann).toEqual([])
    }
  })

  it("doesn't reach what is far off", () => {
    const far = withFighter(beside, at(20.5, 14))
    expect(played(far, NIGHT.searches, holding).at(-1)!.night.packs).toEqual({
      ann: [],
    })
  })

  it("isn't done twice", () => {
    const all = played(beside, 3 * NIGHT.searches, holding)
    expect(all.at(-1)!.night.packs.ann).toHaveLength(2)
    expect(all.at(-1)!.night.searches).toEqual({})
  })

  it("keeps the best of what is too much, and leaves the rest there", () => {
    const full = withNight(beside, {
      places: 2,
      packs: { ann: ["wood", "flour"] },
    })
    const { night } = played(full, NIGHT.searches, holding).at(-1)!
    expect(FOUND.medicine.worth).toBeGreaterThan(FOUND.wood.worth)
    expect(night.packs.ann.toSorted()).toEqual(["flour", "medicine"])
    expect(night.lies.first).toEqual(["wood", "wood"])
    expect(night.found.ann.isFull).toBe(true)
  })
})

describe("what lies in the street", () => {
  it("is drawn anew each night, but for what is always there", () => {
    const nights = [1, 2, 3, 4, 5].map(
      (seed) => street(["ann"], TOWN, seed).night.lies,
    )
    expect(new Set(nights.map((each) => JSON.stringify(each))).size).toBe(5)
    for (const { id, always } of TOWN.spots)
      if (always) for (const lies of nights) expect(lies[id]).toContain(always)
  })
})
