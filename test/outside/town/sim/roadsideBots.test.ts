import { describe, expect, it } from "vitest"
import { ROADSIDE } from "@/src/outside/town/sim/map/roadside"
import type { PlaceId } from "@/src/outside/town/sim/map/kinds"
import { careful, goOut, hasty, type Outcome } from "./raidBots"
import { TILE } from "./map/walking"

/* What the diner and the gas station are like, by bots that fetch something there. */

const SEEDS = [1, 8, 15, 22, 29, 36]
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

it("lets one fetch the food of the diner, by the front and through the woods", () => {
  for (const via of [WAYS.front, WAYS.back]) {
    const games = SEEDS.map((seed) =>
      goOut(hasty, seed, { what: "food", searches: 0, via }),
    )
    expect(mean(games, ({ won }) => won)).toBeGreaterThan(0.6)
  }
})

describe("the gas station", () => {
  const [slowly, quickly] = [careful, hasty].map((bot) =>
    SEEDS.map((seed) => goOut(bot, seed, { what: "fuel" })),
  )

  it("lets one alone come home with fuel", () => {
    const won = mean([...slowly, ...quickly], ({ won }) => won)
    expect(won).toBeGreaterThan(0.4)
  })

  it("has many come and look", () => {
    const games = [...slowly, ...quickly]
    for (const { met } of games) expect(met).toBeGreaterThan(1)
    expect(mean(games, ({ met }) => met)).toBeGreaterThan(3)
  })
})
