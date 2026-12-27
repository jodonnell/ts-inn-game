import { describe, expect, it } from "vitest"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import { careful, goOut, hasty, type Bot, type Outcome } from "./raidBots"

/*
 * What it is like to be hunted, by bots that fetch something. They have all their hearts, so
 * how long they are out there before they are hurt first says how long one with a single one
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

  it("leaves nobody in peace for long", () => {
    for (const { met } of both) expect(met).toBeGreaterThan(2)
    expect(sum(both, ({ lost }) => lost > 0)).toBeGreaterThan(both.length / 2)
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
