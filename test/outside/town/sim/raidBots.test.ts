import { describe, expect, it } from "vitest"
import { NO_ROUNDS } from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import {
  careful,
  goOut,
  hasty,
  sharp,
  type Bot,
  type Outcome,
} from "./raidBots"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import { KNIFE_WARES, PISTOL_STEPS } from "@/src/outside/town/sim/gives"
import { packOf } from "@/src/outside/town/sim/packing"
import type { LootId } from "@/src/outside/town/sim/place"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { at, played, street, withFighter, withNight } from "./field"

/*
 * What it is like to be hunted, by bots that fetch something. They have more hearts than a
 * player, and all the time they want, so how long they are out there before they are hurt first says how long one with a single one
 * lives. Few games, as they take long.
 */

const SEEDS = [1, 8, 15, 22, 29, 36, 43, 50]
const sum = (
  games: readonly Outcome[],
  of: (game: Outcome) => number | boolean,
) => games.reduce((all, game) => all + Number(of(game)), 0)
const all = (bot: Bot, map?: MapId) =>
  SEEDS.map((seed) => goOut(bot, seed, { what: "medicine", searches: 1, map }))

describe.each([undefined, "old"] as const)("going out (%s)", (map) => {
  const [slow, quick] = [careful, hasty].map((bot) => all(bot, map))
  const both = [...slow, ...quick]

  it("can be lived through, by who takes care and by who hurries", () => {
    for (const games of [slow, quick])
      expect(sum(games, ({ won }) => won)).toBeGreaterThan(SEEDS.length * 0.6)
  })

  it("leaves nobody in peace, and doesn't hurt everybody", () => {
    for (const { met } of both) expect(met).toBeGreaterThan(0)
    const hurt = sum(both, ({ lost }) => lost > 0)
    expect(hurt).toBeGreaterThan(0)
    expect(hurt).toBeLessThan(both.length)
  })

  it("gives one a moment before anybody is there", () => {
    for (const { unhurt } of both) expect(unhurt).toBeGreaterThan(3)
  })

  it("hardly ever hurts one by whom one had neither seen nor heard", () => {
    expect(sum(both, ({ unforeseen }) => unforeseen)).toBeLessThanOrEqual(
      sum(both, ({ lost }) => lost) / 6,
    )
  })
})

it("is fought with the knife by who has no rounds left", () => {
  const all = SEEDS.map((seed) =>
    goOut(hasty, seed, { what: "painting", map: "old", isSpared: false }),
  )
  // Each goes out with a few, and what more they did was with the knife.
  const { starts } = RAID.pistol
  expect(sum(all, ({ fired }) => fired > starts)).toBeGreaterThan(0)
})

describe("the rounds that there are", () => {
  // A night with a trip to the diner and one to the gas station
  const nights = SEEDS.map((seed) =>
    (["food", "fuel"] as const).map((what) => goOut(sharp, seed, { what })),
  )
  const needed = sum(nights.flat(), ({ kills }) => kills)
  const had =
    RAID.pistol.starts * nights.length + sum(nights.flat(), (one) => one.found)

  it("are about enough for who hits with every other shot, and no more", () => {
    expect(had).toBeGreaterThan(1.4 * needed)
    expect(had).toBeLessThan(2.4 * needed)
  })
})

it("lets who is good at it come home with one heart, but not always", () => {
  const all = SEEDS.map((seed) =>
    goOut(sharp, seed, { what: "fuel", isSpared: false }),
  )
  const home = sum(all, ({ won }) => won)
  expect(home).toBeGreaterThanOrEqual(SEEDS.length / 4)
  expect(home).toBeLessThan(SEEDS.length)
})

it("makes nobody safe to have all that can be made of a gun", () => {
  const owns = [...PISTOL_STEPS, ...KNIFE_WARES]
  for (const gun of ["nailer3", "shotgun3"] as const) {
    const all = SEEDS.map((seed) =>
      goOut(sharp, seed, {
        ...{ what: "fuel", isSpared: false, owns, brings: [gun] },
        rounds: { ...NO_ROUNDS, shells: 8, nails: 12 },
      }),
    )
    const home = sum(all, ({ won }) => won)
    expect(home).toBeGreaterThanOrEqual(SEEDS.length / 4)
    expect(home).toBeLessThan(SEEDS.length)
  }
})

describe("what one carries", () => {
  const laden = (what: LootId) => [what, what, what, what]

  it("lets one come home with nothing, with much, and with much metal", () => {
    for (const load of [[], laden("wood"), laden("metal")]) {
      const all = SEEDS.map((seed) =>
        goOut(sharp, seed, {
          ...{ what: "fuel", searches: 0, isSpared: false, load },
        }),
      )
      const home = sum(all, ({ won }) => won)
      expect(home).toBeGreaterThanOrEqual(SEEDS.length / 4)
    }
  })

  it("has whoever carries metal found sooner than with as much of anything else", () => {
    const [camp] = ROADSIDE.places.filter(({ id }) => id === "camp")
    /** In how many steps somebody is found who stands still in the woods, in all of these nights. */
    const foundIn = (load: readonly LootId[]) =>
      Array.from({ length: 24 }, (_, seed) => {
        const from = withNight(
          withFighter(street(["ann"], TOWN, seed), at(camp.at.x, camp.at.y)),
          { packs: { ann: packOf(load) } },
        )
        let now = from
        let step = 0
        const isFound = () =>
          Object.values(now.yard.foes).some((e) => e.mind?.mood === "chases")
        for (; step < 800 && !isFound(); step += 1)
          now = played(now, 1, {}, { map: TOWN, first: step })[0]
        return step
      }).reduce((all, each) => all + each, 0)
    expect(foundIn(laden("metal"))).toBeLessThan(0.95 * foundIn(laden("wood")))
  })
})
