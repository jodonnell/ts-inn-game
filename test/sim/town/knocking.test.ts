import { describe, expect, it } from "vitest"
import type { WholeState } from "@/src/game/sim/state"
import { goOut } from "@/src/game/sim/leaving"
import { TILE } from "@/src/sim/town/place"
import { TOWN } from "@/src/sim/town/theMap"
import { farBetween } from "@/src/sim/yard/geometry"
import { YARD } from "@/src/sim/yard/numbers"
import { arenasOf } from "@/src/sim/town/arenas"
import { isClear } from "@/src/sim/yard/paths"
import { begun, withTown } from "./days"

/* Who is shut in knocks all night, and that draws some of them. */

const { baker } = TOWN.people
const nightsOf = (state: WholeState) =>
  Array.from({ length: 12 }, (_, seed) =>
    goOut(state, { ...state.town!, seed: seed * 13 + 1 }),
  )
const nearBaker = ({ yard }: WholeState) =>
  Object.values(yard!.foes).filter((foe) => farBetween(foe, baker) < 10 * TILE)
const mean = (all: readonly number[]) =>
  all.reduce((sum, each) => sum + each, 0) / all.length

describe("who stands about where somebody knocks", () => {
  const alone = begun(["ann"])
  const home = withTown(alone, { baker: { since: 1, place: { x: 0, y: 0 } } })

  it("is there on every night until they are home, and gone then", () => {
    const shutIn = nightsOf(alone).map((each) => nearBaker(each).length)
    const after = nightsOf(home).map((each) => nearBaker(each).length)
    expect(Math.min(...shutIn)).toBeGreaterThanOrEqual(2)
    expect(mean(after)).toBeLessThan(mean(shutIn) - 1)
  })

  it("is more for two", () => {
    const [one, two] = [alone, begun(["ann", "ben"])].map((state) =>
      mean(nightsOf(state).map((each) => nearBaker(each).length)),
    )
    expect(two).toBeGreaterThan(one)
  })

  it("stands where there is room, and not right beside them", () => {
    const { ways } = arenasOf(TOWN)
    for (const night of nightsOf(alone))
      for (const foe of nearBaker(night)) {
        const { radius } = YARD.foes[foe.kind]
        expect(isClear(ways, foe, foe, radius)).toBe(true)
        expect(farBetween(foe, baker)).toBeGreaterThan(2 * TILE)
      }
  })
})
