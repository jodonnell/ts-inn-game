import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import {
  kitOf,
  NO_ROUNDS,
  roundsOf,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import {
  FOUND,
  LOOT,
  ROUNDS,
  takenUp,
  WARES,
  type WareId,
} from "@/src/outside/town/sim/gives"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { doing } from "../../combat/sim/yard/play"
import type { Kept } from "@/src/outside/town/sim/state"
import { beginStreet } from "@/src/outside/town/sim/stepStreet"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withNight,
  type Street,
} from "./field"

/* What one finds to fight with is a thing as all others, until one has it in hand. */

const spot = "first"
/** Ann before something that is searched already, with this in it. */
const before = (
  lies: readonly LootId[],
  pack: readonly LootId[] = [],
): Street =>
  withNight(withFighter(street(), at(20.5, 11.7)), {
    lies: { [spot]: lies },
    uncovered: { [spot]: { shown: lies.length, took: 0 } },
    searches: { ann: { spot, since: 0, stands: true } },
    packs: { ann: packOf(pack) },
  })
const step = (from: Street, inputs: Inputs = {}, steps = 1) =>
  played(from, steps, inputs).at(-1)!
const saying = (choice: string): Inputs => ({ ann: { ...NO_INPUT, choice } })
const annOf = ({ yard }: Street) => yard.fighters.ann
const armsOf = (street: Street) =>
  kitOf(annOf(street)).arms.map(({ kind }) => kind)

describe("something to fight with", () => {
  it("is at hand once it is in the backpack, and takes up room there", () => {
    const has = step(before(["shotgun", "shells"]), saying("all"))
    expect(whatIn(has.night.packs.ann)).toEqual(["shotgun"])
    expect(takenUp(whatIn(has.night.packs.ann))).toBeGreaterThan(0)
    expect(armsOf(has)).toEqual(["shotgun"])
    // Rounds are in one's pockets.
    expect(roundsOf(annOf(has)).shells).toBe(ROUNDS.shells)
    expect(kitOf(annOf(has)).arms[0].loaded).toBe(RAID.arms.shotgun.holds)
  })

  it("isn't any more once it is put back", () => {
    const has = step(before(["nailer"]), saying("all"))
    expect(armsOf(has)).toEqual(["nailer"])
    const without = step(has, saying("drop 0"))
    expect(armsOf(without)).toEqual([])
    expect(without.night.lies[spot]).toEqual(["nailer"])
  })

  it("is taken only once of each kind", () => {
    const two = step(before(["nailer", "nailer"]), saying("all"))
    expect(whatIn(two.night.packs.ann)).toEqual(["nailer"])
    expect(two.night.lies[spot]).toContain("nailer")
  })

  it("has a bandage gone from the backpack once it is used", () => {
    const packs = { ann: packOf(["bandage", "wood", "bandage"]) }
    const hurt = withFighter(withNight(street(), { packs }), {
      hearts: 1,
      gear: { hearts: 6, speed: 720, rounds: 10 },
    })
    const ready = step(hurt)
    const { takes, hearts } = RAID.bandage
    const inputs = (_: Street, now: number) => ({
      ann: doing(now === 1 ? { binds: true } : {}),
    })
    const after = played(ready, takes + 3, inputs, { first: 1 }).at(-1)!
    expect(annOf(after).hearts).toBe(1 + hearts)
    expect(whatIn(after.night.packs.ann)).toEqual(["wood", "bandage"])
    expect(kitOf(annOf(after)).bandages).toBe(1)
  })
})

describe("the pistol's rounds", () => {
  const { starts, holds } = RAID.pistol
  /** Ann as she goes out, with so many kept from the night before. */
  const goesOut = (
    cartridges: number | null,
    owns: readonly WareId[] = [],
  ): Street =>
    beginStreet(FIELD, {
      ...{ seed: 1, step: 0, owns, places: 8, isBakerHome: true },
      players: [
        {
          ...{ id: "ann", meals: [] },
          ...(cartridges !== null && {
            kept: { arms: [], rounds: { ...NO_ROUNDS, cartridges } },
          }),
        },
      ],
    })
  const has = (street: Street) => [
    annOf(street).rounds,
    kitOf(annOf(street)).cartridges,
  ]

  it("are at least as many as anybody starts with, and all that one kept", () => {
    expect(has(goesOut(null))).toEqual([holds, starts - holds])
    expect(has(goesOut(1))).toEqual([holds, starts - holds])
    expect(has(goesOut(starts + 7))).toEqual([holds, starts + 7 - holds])
  })

  it("aren't more for who has a larger magazine, but more of them are in it", () => {
    const larger = holds + WARES.magazine.rounds
    const [inIt, spare] = has(goesOut(null, ["magazine"]))
    expect([inIt, spare]).toEqual([larger, starts - larger])
    expect(has(goesOut(larger + 2, ["magazine"]))).toEqual([larger, 2])
  })

  it("are found a few at a time, and are in one's pockets at once", () => {
    const from = before(["cartridges", "cartridges"])
    const found = step(from, saying("all"))
    expect(found.night.packs.ann).toEqual([])
    const spare = (street: Street) => kitOf(annOf(street)).cartridges
    expect(spare(found) - spare(from)).toBe(2 * ROUNDS.cartridges)
    expect(ROUNDS.cartridges).toBeLessThan(starts)
  })
})

it("leaves out a weapon that there is no more, with who had one", () => {
  // The mop was one once.
  const arms = ["mop", "shotgun"] as unknown as Kept["arms"]
  const rounds = { shells: 3, nails: 0 } as Rounds
  const begun = beginStreet(FIELD, {
    ...{ seed: 1, step: 0, owns: [], places: 8, isBakerHome: true },
    players: [
      // Nor were there any of the pistol's rounds.
      { id: "ann", meals: [], kept: { arms, rounds } },
    ],
  })
  expect(whatIn(begun.night.packs.ann)).toEqual(["shotgun"])
  expect(armsOf(begun)).toEqual(["shotgun"])
  expect(roundsOf(annOf(begun))).toEqual({
    ...{ shells: 3, nails: 0, cartridges: RAID.pistol.starts },
  })
})

describe("what lies in the town to fight with", () => {
  const nights = Array.from(
    { length: 20 },
    (_, seed) => street(["ann"], TOWN, seed).night.lies,
  )
  const ARMS = ["shotgun", "nailer"] as const

  it("is there every night, and never without rounds for it", () => {
    for (const lies of nights)
      expect(
        Object.values(lies)
          .flat()
          .some((each) => ARMS.some((arm) => arm === each)),
      ).toBe(true)
    const all = nights.flatMap((lies) => Object.values(lies))
    const with_ = (what: LootId) => all.filter((each) => each.includes(what))
    expect(with_("shotgun").every((each) => each.includes("shells"))).toBe(true)
    expect(with_("nailer").every((each) => each.includes("nails"))).toBe(true)
  })

  it("has the shotgun further from the inn than the nail gun", () => {
    const worth = (what: LootId) => {
      const { lies } = FOUND[what]
      const sum = ([1, 2, 3, 4] as const).map((danger) => [
        ...[lies[danger], lies[danger] * danger],
      ])
      const [many, weighed] = [0, 1].map((i) =>
        sum.reduce((all, each) => all + each[i], 0),
      )
      return weighed / many
    }
    expect(worth("shotgun")).toBeGreaterThan(worth("nailer"))
    expect(LOOT).toEqual(expect.arrayContaining([...ARMS]))
  })
})
