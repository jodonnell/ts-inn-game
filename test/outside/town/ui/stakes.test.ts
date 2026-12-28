import { expect, it } from "vitest"
import type { LootId } from "@/src/outside/town/sim/place"
import { packOf } from "@/src/outside/town/sim/packing"
import type { Freed, Night } from "@/src/outside/town/sim/state"
import { loudnessFor, stakesOf, STEMS } from "@/src/outside/town/ui/stakes"
import { street } from "../sim/field"

const { night } = street(["ann", "ben"])
const carrying = (...what: readonly LootId[]): Night => ({
  ...night,
  packs: { ...night.packs, ann: packOf(what) },
})
const mixOf = (each: Night, id = "ann") => loudnessFor(stakesOf(each, id))
/** Which stems are heard at all. */
const heardIn = (each: Night, id?: string) => {
  const mix = mixOf(each, id)
  return STEMS.filter((stem) => mix[stem] > 0)
}

it("has only the dread heard by who has nothing to lose", () => {
  expect(heardIn(carrying())).toEqual(["dread"])
})

it("has more heard the more what one carries is worth, and never less of anything", () => {
  const packs = [
    carrying(),
    carrying("tins", "money"),
    carrying("medicine", "coffee"),
    carrying("silver", "silver", "medicine"),
  ]
  const mixes = packs.map((each) => mixOf(each))
  mixes.slice(1).forEach((mix, i) => {
    for (const stem of STEMS)
      expect(mix[stem]).toBeGreaterThanOrEqual(mixes[i][stem])
    expect(mix).not.toEqual(mixes[i])
  })
  // All but what is for one thing only
  expect(heardIn(packs.at(-1)!)).toEqual(
    STEMS.filter((each) => each !== "lure"),
  )
})

it("goes by one's own backpack, and not by a friend's", () => {
  expect(heardIn(carrying("painting"), "ben")).toEqual(["dread"])
})

it("doesn't count the weapons and bandages that one goes out with", () => {
  expect(heardIn(carrying("shotgun", "nailer", "bandage"))).toEqual(["dread"])
})

it("has the lure heard with what there is only one of, and all of it more intense", () => {
  for (const what of ["trophy", "burner"] as const) {
    const heard = heardIn(carrying(what))
    expect(heard).toContain("lure")
    expect(heard).toContain("break")
  }
  // It is worth less than this, which anybody can find.
  expect(heardIn(carrying("silver"))).not.toContain("lure")
})

it("has it heard with the fuel of the first trip, and with none after that", () => {
  const fuel = carrying("littleFuel")
  expect(heardIn({ ...fuel, first: {} })).toContain("lure")
  expect(heardIn(fuel)).not.toContain("lure")
})

it("has it heard while somebody is brought home", () => {
  const captive = (does: Freed["does"]): Night => ({
    ...carrying(),
    captive: { ...night.captive!, does },
  })
  expect(heardIn(captive("waits"))).not.toContain("lure")
  expect(heardIn(captive("follows"))).toContain("lure")
  expect(heardIn(captive("ducks"))).toContain("lure")
  expect(heardIn(captive("hides"))).not.toContain("lure")
})
