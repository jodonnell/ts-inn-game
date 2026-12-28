import { expect, it } from "vitest"
import type { LootId } from "@/src/outside/town/sim/place"
import { packOf } from "@/src/outside/town/sim/packing"
import type { Freed, Night } from "@/src/outside/town/sim/state"
import {
  loudnessFor,
  momentOf,
  stakesOf,
  STEMS,
} from "@/src/outside/town/ui/stakes"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { Mood } from "@/src/outside/combat/sim/raid/state"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { FOUND } from "@/src/outside/town/sim/gives"
import { OWN_PACK } from "@/src/outside/town/sim/searching"
import { TILE } from "@/src/outside/town/sim/place"
import { FIELD, street, withFoe } from "../sim/field"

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

it("drives those that hunt harder with a fortune than they ever are before", () => {
  const some = loudnessFor({ much: 0.7, isDear: false })
  const fortune = loudnessFor({ much: 1, isDear: false })
  for (const stem of ["pulse", "break", "chase"] as const)
    expect(fortune[stem]).toBeGreaterThan(some[stem])
  // They stand out more, rather than all of it getting louder.
  expect(fortune.dread).toBe(some.dread)
})

it("has what there is only one of be nearly as intense by itself as a fortune", () => {
  const { chase } = mixOf(carrying("burner"))
  const fortune = loudnessFor({ much: 1, isDear: false }).chase
  expect(chase).toBeGreaterThan(fortune / 2)
  expect(chase).toBeLessThan(fortune)
})

it("has more to come after any one thing that is found", () => {
  for (const what of Object.keys(FOUND) as LootId[])
    expect(stakesOf(carrying(what), "ann").much).toBeLessThan(1)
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

const { ways } = arenasOf(FIELD)
const momentIn = (now: ReturnType<typeof street>) =>
  momentOf(ways, now, 0, "ann")

it("tells of a hunter only once they are after somebody, and near enough to be heard", () => {
  const { pads, gallops } = RAID.hearing.reach
  const hunted = (mood: Mood, far: number) => {
    const from = street(["ann"])
    const { x, y } = from.yard.fighters.ann
    const there = withFoe(from, { x: x + far, y }, { kind: "clay" })
    const { foe } = there.yard.foes
    const foes = { foe: { ...foe, mind: { ...foe.mind!, mood } } }
    return momentIn({ ...there, yard: { ...there.yard, foes } }).isHunted
  }
  expect(hunted("chases", gallops - TILE)).toBe(true)
  expect(hunted("chases", gallops + TILE)).toBe(false)
  expect(hunted("hunts", pads - TILE)).toBe(false)
})

it("tells what is searched, how much of it is uncovered, and if the last of that is rare", () => {
  const { yard, night } = street(["ann"])
  const searching = (spot: string, shown: number) =>
    momentIn({
      yard,
      night: {
        ...night,
        lies: { box: ["tins", "silver"] },
        uncovered: { box: { shown, took: 0 } },
        searches: { ann: { spot, since: 0 } },
      },
    }).search
  expect(momentIn({ yard, night }).search).toBeNull()
  expect(searching(OWN_PACK, 0)).toBeNull()
  expect(searching("box", 0)).toMatchObject({ spot: "box", isRare: false })
  expect(searching("box", 1)).toMatchObject({ shown: 1, isRare: false })
  expect(searching("box", 2)).toMatchObject({ shown: 2, isRare: true })
})
