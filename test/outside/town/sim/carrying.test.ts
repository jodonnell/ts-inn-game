import { describe, expect, it } from "vitest"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { carriedBy, loudnessOf } from "@/src/outside/town/sim/carrying"
import { placesIn } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import { TILE, type LootId } from "@/src/outside/town/sim/place"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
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
