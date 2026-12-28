import { describe, expect, it } from "vitest"
import { GUN_STEPS, KNIFE_STEPS } from "@/src/outside/combat/sim/raid/betters"
import { gunWith, kitOf, NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { leftBehind, takingUp } from "@/src/outside/town/sim/bags"
import { isBags, isLoot } from "@/src/outside/town/sim/check"
import {
  chestDoes,
  inCells,
  isChestChoice,
  partedWith,
  partingOf,
  type Store,
} from "@/src/outside/town/sim/chest"
import {
  FOUND,
  gearFor,
  KNIFE_WARES,
  LOOT,
  PISTOL_STEPS,
} from "@/src/outside/town/sim/gives"
import { CHEST } from "@/src/outside/town/sim/numbers"
import { gapFor, packOf, whatIn } from "@/src/outside/town/sim/packing"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import type { Night } from "@/src/outside/town/sim/state"
import { streetHudOf } from "@/src/outside/town/ui/townHud"
import { at, FIELD, played, street, withFighter, withNight } from "./field"

/* A weapon that was bettered at the inn stays that one wherever it goes. */

const BEST = gunWith("shotgun", GUN_STEPS)
const saying = (choice: string): Inputs => ({ ann: { ...NO_INPUT, choice } })
const armsOf = ({ yard }: ReturnType<typeof street>) =>
  kitOf(yard.fighters.ann).arms

const out = () =>
  beginStreet(FIELD, {
    ...{ seed: 1, step: 0, owns: [], places: 8 },
    players: [
      {
        ...{ id: "ann", meals: [] },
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

  it("lies in the suitcase of who has lost it, for whoever fetches that", () => {
    const { yard, night } = out()
    const bags = leftBehind(yard, night.packs, () => false)
    expect(bags[0].what).toEqual([BEST])
    expect(isBags(JSON.parse(JSON.stringify(bags)))).toBe(true)
    const next = takingUp({ ...night, packs: { ann: [] }, bags }, "ann", 0)
    expect(whatIn(next.night.packs.ann)).toEqual([BEST])
  })

  it("is fetched in the place of a plain one, which is left there", () => {
    const { yard, night } = out()
    const bags = leftBehind(yard, night.packs, () => false)
    const plain = packOf(["wood", "shotgun"])
    const from = { ...night, packs: { ann: plain }, bags }
    const next = takingUp(from, "ann", 0).night
    expect(whatIn(next.packs.ann)).toEqual(["wood", BEST])
    expect(next.bags[0].what).toEqual(["shotgun"])
    // Nor is it given for a worse one after that.
    expect(takingUp(next, "ann", 0).night).toEqual(next)
    const promptIn = (now: Night) => {
      const owner = yard.fighters.ann
      const [bag] = now.bags
      const there = { ...now, bags: [{ ...bag, x: owner.x, y: owner.y }] }
      const time = { step: 0, minute: 0 }
      return streetHudOf(FIELD, yard, { nights: 0, night: there }, time, "ann")
        .prompt
    }
    expect(promptIn(from)).toBe("fetchBag")
    expect(promptIn(next)).toBe("bagIsFull")
  })

  it("isn't carried beside another of its kind", () => {
    expect(gapFor(packOf(["shotgun"]), 8, BEST)).toBeNull()
    expect(gapFor(packOf([BEST]), 8, "shotgun")).toBeNull()
    expect(gapFor(packOf(["shotgun"]), 8, gunWith("nailer", 1))).not.toBeNull()
  })

  it("can be put away, taken out and sold like any other", () => {
    const stock = Object.fromEntries(LOOT.map((each) => [each, 0]))
    const store: Store = {
      ...{ chest: [], places: 8, packs: { ann: packOf([BEST]) } },
      stock: stock as Store["stock"],
    }
    const put = chestDoes(store, "ann", "drop 0")
    expect(whatIn(put.chest)).toEqual([BEST])
    const cell = inCells(put.chest).indexOf(BEST)
    expect(cell).toBeLessThan(CHEST.columns * CHEST.rows)
    const sells = partingOf("sell", BEST, cell, true)
    expect(isChestChoice(sells)).toBe(true)
    expect(partedWith(put, "ann", sells)?.what).toBe(BEST)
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

describe("the pistol and the knife", () => {
  it("are as good for all who go out as the inn has had them made", () => {
    for (const many of PISTOL_STEPS.keys()) {
      const gear = gearFor([], PISTOL_STEPS.slice(0, many + 1))
      expect(gear.pistol).toBe(many + 1)
    }
    expect(gearFor([], PISTOL_STEPS.slice(0, 1)).rounds).toBeGreaterThan(
      gearFor([], []).rounds,
    )
    expect(gearFor([], KNIFE_WARES).knife).toBe(KNIFE_STEPS)
    expect(gearFor([], [])).not.toHaveProperty("pistol")
    expect(gearFor([], [])).not.toHaveProperty("knife")
    const { yard } = street(["ann", "bob"], FIELD, 1, [
      ...PISTOL_STEPS,
      ...KNIFE_WARES,
    ])
    for (const id of ["ann", "bob"])
      expect(yard.fighters[id].gear).toMatchObject({
        ...{ pistol: GUN_STEPS, knife: KNIFE_STEPS },
      })
  })
})
