import { expect, it } from "vitest"
import { REFUGE_TOWN } from "@/src/outside/town/sim/map/refuge"
import { hasty, goOut } from "./raidBots"
import { TILE } from "./map/walking"

/* Whether what the boy needs can be fetched before a player's air is gone, by a bot that hurries. */

const SEEDS = [1, 8, 15, 22, 29, 36]
/** The least that anybody has: after a night in bad air. See OUTDOORS in the refuge's numbers. */
const SHORTEST = 60

it("lets one who hurries be home with the medicine before their time is up", () => {
  const { x, y } = REFUGE_TOWN.places.find(({ id }) => id === "ambulance")!.at
  const games = SEEDS.map((seed) =>
    goOut(hasty, seed, {
      ...{ what: "medicine", searches: 0, map: "refuge" },
      via: [{ x: x * TILE, y: y * TILE }],
    }),
  )
  const inTime = games.filter((each) => each.won && each.outdoors < SHORTEST)
  expect(inTime.length).toBeGreaterThanOrEqual(SEEDS.length / 2)
})
