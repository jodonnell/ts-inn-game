import { describe, expect, it } from "vitest"
import { beginStreet, type Street } from "@/src/outside/town/sim/stepStreet"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { isClear } from "@/src/outside/combat/sim/yard/paths"

const TOWN = mapOf("old")

/* Who is shut in knocks all night, and that draws some of them. */

const { baker } = TOWN.people
const nightsOf = (players: readonly string[], isBakerHome = false) =>
  Array.from({ length: 12 }, (_, i) =>
    beginStreet(TOWN, {
      ...{ seed: i * 354_224_848 + 1, step: 0, places: 8, isBakerHome },
      ...{ players: players.map((id) => ({ id, meals: [] })), owns: [] },
    }),
  )
const nearBaker = ({ yard }: Street) =>
  Object.values(yard.foes).filter((foe) => farBetween(foe, baker) < 10 * TILE)
const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / all.length

describe("who stands about where somebody knocks", () => {
  const alone = nightsOf(["ann"])

  it("is there on every night until they are home, and gone then", () => {
    const shutIn = alone.map((each) => nearBaker(each).length)
    const after = nightsOf(["ann"], true).map((each) => nearBaker(each).length)
    expect(Math.min(...shutIn)).toBeGreaterThanOrEqual(2)
    expect(mean(after)).toBeLessThan(mean(shutIn) - 1)
  })

  it("is more for two", () => {
    const [one, two] = [alone, nightsOf(["ann", "ben"])].map((nights) =>
      mean(nights.map((each) => nearBaker(each).length)),
    )
    expect(two).toBeGreaterThan(one)
  })

  it("stands where there is room, and not right beside them", () => {
    const { ways } = arenasOf(TOWN)
    for (const night of alone)
      for (const foe of nearBaker(night)) {
        const { radius } = YARD.foes[foe.kind]
        expect(isClear(ways, foe, foe, radius)).toBe(true)
        expect(farBetween(foe, baker)).toBeGreaterThan(2 * TILE)
      }
  })

  it("draws nobody on a map where enough are about", () => {
    const begins = {
      ...{ seed: 5, step: 0, places: 8, isBakerHome: false, owns: [] },
      players: [{ id: "ann", meals: [] }],
    }
    const ids = (map: TownMap) =>
      Object.keys(beginStreet(map, begins).yard.foes).join()
    expect(ids(TOWN)).toMatch(/knock/)
    expect(ids({ ...TOWN, isQuiet: true })).not.toMatch(/knock/)
  })
})
