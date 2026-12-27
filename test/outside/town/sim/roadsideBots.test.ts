import { describe, expect, it } from "vitest"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import type { PlaceId } from "@/src/outside/town/sim/map/kinds"
import { careful, goOut, hasty, quiet, type Outcome } from "./raidBots"
import { TILE } from "./map/walking"

/* What the diner and the gas station are like, by bots that fetch something there. */

const SEEDS = [1, 8, 15, 22, 29, 36, 43, 50]
const at = (id: PlaceId) => {
  const { x, y } = ROADSIDE.places.find((place) => place.id === id)!.at
  return { x: x * TILE, y: y * TILE }
}
const WAYS = {
  front: [at("dinerLot"), at("dinerKitchen")],
  back: [at("camp"), at("forest"), at("dinerAlley"), at("dinerKitchen")],
}
const mean = (
  games: readonly Outcome[],
  of: (game: Outcome) => number | boolean,
) => games.reduce((all, game) => all + Number(of(game)), 0) / games.length

describe("the diner", () => {
  const food = { what: "food" as const, searches: 0 }
  const [quietly, slowly] = [quiet, careful].map((bot) =>
    SEEDS.map((seed) => goOut(bot, seed, { ...food, via: WAYS.front })),
  )

  it("can be walked through without a shot, to the food at the back", () => {
    expect(mean(quietly, ({ fired }) => fired === 0)).toBeGreaterThan(0.2)
  })

  it("can be done quietly and loudly, by the front and through the woods", () => {
    const round = SEEDS.map((seed) =>
      goOut(careful, seed, { ...food, via: WAYS.back }),
    )
    for (const games of [quietly, slowly, round])
      expect(mean(games, ({ won }) => won)).toBeGreaterThan(0.7)
  })
})

describe("the gas station", () => {
  const [slowly, quickly] = [careful, hasty].map((bot) =>
    SEEDS.map((seed) => goOut(bot, seed, { what: "fuel" })),
  )

  it("lets one alone come home with fuel, who takes care", () => {
    expect(mean(slowly, ({ won }) => won)).toBeGreaterThan(0.7)
  })

  it("has many come and look, and is worse for who only runs", () => {
    expect(mean(slowly, ({ met }) => met)).toBeGreaterThan(2)
    expect(mean(quickly, ({ lost }) => lost)).toBeGreaterThan(
      mean(slowly, ({ lost }) => lost),
    )
  })
})

it("hurts nobody before there was time to understand what goes on", () => {
  const all = (["food", "fuel"] as const).flatMap((what) =>
    SEEDS.map((seed) => goOut(careful, seed, { what, searches: 0 })),
  )
  const early = all.filter(
    ({ hurtAfter }) => hurtAfter !== null && hurtAfter < 3,
  )
  expect(early.length).toBeLessThanOrEqual(all.length / 8)
  expect(mean(all, ({ unforeseen }) => unforeseen)).toBeLessThan(0.3)
})
