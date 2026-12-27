import { describe, expect, it } from "vitest"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { careful, goOut, hasty, type Bot, type Outcome } from "./raidBots"

/* How hard it is out there, by bots that fetch something. Few games, as they take long. */

const SEEDS = [1, 8, 15, 22, 29, 36, 43, 50]
const sum = (
  games: readonly Outcome[],
  of: (game: Outcome) => number | boolean,
) => games.reduce((all, game) => all + Number(of(game)), 0)
const all = (bot: Bot, what: "trophy" | "painting") =>
  SEEDS.map((seed) => goOut(bot, seed, { what, map: "old" }))

describe("going out into the old town", () => {
  // It lies in the Grand Hotel, which is where it is worst.
  const [slow, quick] = [careful, hasty].map((bot) => all(bot, "painting"))

  it("goes well for who walks slowly and looks about, and near the inn for nothing", () => {
    expect(sum(slow, ({ won }) => won)).toBeGreaterThan(SEEDS.length * 0.4)
    const near = all(careful, "trophy")
    expect(sum(near, ({ won }) => won)).toBe(SEEDS.length)
    expect(sum(near, ({ lost }) => lost)).toBeLessThanOrEqual(SEEDS.length)
  })

  it("is real trouble at the far end for who runs through and shoots at everything", () => {
    expect(sum(quick, ({ lost }) => lost)).toBeGreaterThan(
      1.05 * sum(slow, ({ lost }) => lost),
    )
    expect(sum(quick, ({ won }) => won)).toBeLessThanOrEqual(
      sum(slow, ({ won }) => won),
    )
  })

  it("hardly ever hurts one by whom one had neither seen nor heard", () => {
    const both = [...slow, ...quick]
    expect(sum(both, ({ unforeseen }) => unforeseen)).toBeLessThan(
      sum(both, ({ lost }) => lost) / 10,
    )
  })
})

it("is fought with the knife by who has no rounds left", () => {
  const all = SEEDS.map((seed) =>
    goOut(hasty, seed, { what: "painting", map: "old", isPlenty: false }),
  )
  // Each goes out with a few, and what more they did was with the knife.
  const { starts } = RAID.pistol
  expect(sum(all, ({ fired }) => fired > starts)).toBeGreaterThan(0)
})
