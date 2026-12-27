import { describe, expect, it } from "vitest"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { carriedBy, loudnessOf } from "@/src/outside/town/sim/carrying"
import { FOUND, placesIn } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { doing } from "../../combat/sim/yard/play"
import {
  at,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
  type Street,
} from "./field"

/* What it does to somebody out there what they have in their backpack. */

const SMALL = placesIn([])
const LARGE = placesIn(["backpack"])
/** So many places of a backpack taken up. */
const taking = (many: number, places = SMALL) =>
  packOf(
    Array.from({ length: many }, () => "tins" as const),
    places,
  )
const loud = (many: number, places = SMALL) =>
  carriedBy({ packs: { ann: taking(many, places) } }).ann.loud
const upTo = (most: number) => Array.from({ length: most + 1 }, (_, i) => i)

describe("a backpack", () => {
  it("is as quiet as none while it is empty, and never gets quieter", () => {
    expect(loud(0)).toBe(100)
    const all = upTo(LARGE).map((many) => loud(many, LARGE))
    expect(all).toEqual(all.toSorted((one, other) => one - other))
    expect(loud(SMALL)).toBeGreaterThan(130)
  })

  it("gets louder in even steps, which the sign has one mark for each of", () => {
    for (const places of [SMALL, LARGE]) {
      const all = [...new Set(upTo(places).map((each) => loud(each, places)))]
      const by = all.slice(1).map((each, i) => each - all[i])
      expect(new Set(by).size).toBe(1)
      const { is, most } = loudnessOf(taking(places, places), places)
      expect([is, most]).toEqual([all.length - 1, all.length - 1])
      expect(loudnessOf([], places)).toEqual({ is: 0, most })
    }
  })

  it("leaves a shot louder than a run with a full one of the usual size", () => {
    const { shot, run } = RAID.noises
    expect((run * loud(SMALL)) / 100).toBeLessThan(shot)
  })
})

describe("metal", () => {
  const strays = (...all: readonly LootId[]) =>
    carriedBy({ packs: { ann: packOf(all, LARGE) } }).ann.strays
  const metal = (many: number) =>
    Array.from({ length: many }, () => "metal" as const)

  it("gives away better where one is, the more of it one has, and nothing else does", () => {
    expect(strays()).toBe(100)
    expect(strays("wood", "silver", "tins")).toBe(100)
    const [none, one, two, three] = [0, 1, 2, 3].map((many) =>
      strays(...metal(many)),
    )
    expect(one).toBeLessThan(none)
    expect(two).toBeLessThan(one)
    expect(three).toBeLessThan(two)
  })

  it("never has them know exactly where that is", () => {
    const { least } = RAID.hunters.strays
    const full = strays(...metal(LARGE / FOUND.metal.size))
    expect((least * full) / 100).toBeGreaterThan(2 * TILE)
  })

  it("is what is known of the one of two who carries it, and not of the other", () => {
    const starts = { ann: at(14, 15), bob: at(46, 15) }
    const from = Object.entries(starts).reduce(
      (now, [who, place]) => withFighter(now, place, who),
      withFoe(street(["ann", "bob"]), at(30, 15), {
        ...{ kind: "clay", left: 1, mind: huntingAt(at(30, 15), 0) },
      }),
    )
    const [metals, woods] = (["metal", "wood"] as const).map((what) =>
      packOf([what, what, what, what]),
    )
    /** How far off the first idea of them is, on each of some nights, and of whom it is. */
    const ideas = (packs: Street["night"]["packs"]) =>
      Array.from({ length: 12 }, (_, seed) => {
        const night = withNight(from, { packs })
        const now = { ...night, yard: { ...night.yard, seed } }
        const idea = played(now, 1)[0].yard.foes.foe.mind!.at!
        const [ann, bob] = [starts.ann, starts.bob].map((each) =>
          farBetween(each, idea),
        )
        return { who: ann < bob ? "ann" : "bob", off: Math.min(ann, bob) }
      })
    const none = ideas({ ann: woods, bob: woods })
    expect(new Set(none.map(({ who }) => who)).size).toBe(2)
    for (const carrier of ["ann", "bob"] as const) {
      const some = ideas({ ann: woods, bob: woods, [carrier]: metals })
      some.forEach(({ who, off }, i) => {
        expect(who).toBe(none[i].who)
        if (who === carrier) expect(off).toBeLessThan(none[i].off)
        else expect(off).toBe(none[i].off)
      })
    }
  })
})

describe("in the street", () => {
  const { run } = RAID.noises
  const [aim, way] = [TURN / 4, TURN / 4]
  const running = doing({ aim, way }, { runs: true })
  const from = withFighter(street(["ann", "bob"]), at(20, 20))
  /** Whether somebody hears Ann run who only does if she is louder than with an empty one. */
  const isHeard = (packs: Street["night"]["packs"]) => {
    const foe = withFoe(from, at(20 + run / TILE + 1, 20))
    const all = played(withNight(foe, { packs }), 2, { ann: running })
    return all.at(-1)!.yard.foes.foe.mind!.mood !== "dozes"
  }

  it("has who runs with a full one heard further, and nobody else", () => {
    const full: LootId[] = ["wood", "wood", "wood", "wood"]
    expect(isHeard({ ann: [], bob: [] })).toBe(false)
    expect(isHeard({ ann: packOf(full), bob: [] })).toBe(true)
    expect(isHeard({ ann: [], bob: packOf(full) })).toBe(false)
  })
})
