import { describe, expect, it } from "vitest"
import { GUN_STEPS } from "@/src/outside/combat/sim/raid/betters"
import { gunWith, kitOf, NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isLoot } from "@/src/outside/town/sim/check"
import { FOUND } from "@/src/outside/town/sim/gives"
import { gapFor, packOf, whatIn } from "@/src/outside/town/sim/packing"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import { at, FIELD, played, street, withFighter, withNight } from "./field"

/* A weapon that was bettered at the inn stays that one wherever it goes. */

const BEST = gunWith("shotgun", GUN_STEPS)
const saying = (choice: string): Inputs => ({ ann: { ...NO_INPUT, choice } })
const armsOf = ({ yard }: ReturnType<typeof street>) =>
  kitOf(yard.fighters.ann).arms

const out = () =>
  beginStreet(FIELD, {
    ...{ seed: 1, step: 0, places: 8 },
    players: [
      {
        id: "ann",
        kept: { arms: [BEST], rounds: { ...NO_ROUNDS, shells: 9 } },
      },
    ],
  })

describe("a bettered weapon", () => {
  it("is taken along as it is", () => {
    expect(whatIn(out().night.packs.ann)).toEqual([BEST])
    expect(armsOf(out())).toMatchObject([{ kind: "shotgun", steps: GUN_STEPS }])
  })

  it("is the same once it was put into something out there, and taken out", () => {
    const spot = "first"
    const from = withNight(withFighter(out(), at(20.5, 11.7)), {
      uncovered: { [spot]: { shown: 1, took: 0 } },
      lies: { [spot]: ["wood"] },
      searches: { ann: { spot, since: 0, stands: true } },
    })
    const without = played(from, 1, saying("drop 0")).at(-1)!
    expect(without.night.lies[spot]).toEqual(["wood", BEST])
    expect(armsOf(without)).toEqual([])
    const again = played(without, 1, saying("take 1")).at(-1)!
    expect(armsOf(again)).toMatchObject([{ steps: GUN_STEPS }])
  })

  it("isn't carried beside another of its kind", () => {
    expect(gapFor(packOf(["shotgun"]), 8, BEST)).toBeNull()
    expect(gapFor(packOf([BEST]), 8, "shotgun")).toBeNull()
    expect(gapFor(packOf(["shotgun"]), 8, gunWith("nailer", 1))).not.toBeNull()
  })
})

it("is worth more than one that nobody has worked on, and never just lies there", () => {
  for (const kind of ["shotgun", "nailer"] as const)
    for (let steps = 1; steps <= GUN_STEPS; steps += 1) {
      const { worth, lies, size } = FOUND[gunWith(kind, steps)]
      expect(worth).toBeGreaterThan(FOUND[gunWith(kind, steps - 1)].worth)
      expect(size).toBe(FOUND[kind].size)
      expect(Object.values(lies)).toEqual([0, 0, 0, 0])
    }
  expect(isLoot(`shotgun${GUN_STEPS + 1}`)).toBe(false)
})
