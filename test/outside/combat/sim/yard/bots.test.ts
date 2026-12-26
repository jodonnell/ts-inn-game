import { describe, expect, it } from "vitest"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { playOut, rolls, stands, walksOnly, type Bot } from "./bots"

/* How hard the yard is, by bots that play it. Few games each, as they take long. */

const SEEDS = [1, 8, 15, 22, 29]
const { hearts } = YARD.fighter

/** How many of the games got through a wave that they began with, and what it cost them. */
const inWave = (bots: readonly Bot[], wave: number) => {
  const games = SEEDS.map((seed) =>
    playOut(bots, seed, { from: wave, to: wave }),
  )
  return {
    through: games.filter(({ waves }) => waves > wave).length,
    lost: games.reduce((sum, { lost }) => sum + (lost[wave] ?? 0), 0),
  }
}

describe("how hard the yard is", () => {
  it("lets anybody through the first wave", () => {
    expect(inWave([stands], 0).through).toBe(SEEDS.length)
  })

  it("is lost by whoever stands still, alone and for two", () => {
    for (const bots of [[stands], [stands, stands]])
      for (const seed of SEEDS)
        expect(playOut(bots, seed).waves).toBeLessThan(4)
  })

  it("has a fifth wave that is hard, but can be won", () => {
    const fifth = inWave([rolls], 4)
    expect(fifth.through).toBeGreaterThan(SEEDS.length / 2)
    expect(fifth.lost).toBeGreaterThan(inWave([rolls], 1).lost)
    // More than a heart in each game
    expect(fifth.lost).toBeGreaterThan(SEEDS.length)
    expect(fifth.lost).toBeLessThan(SEEDS.length * hearts)
  })

  it("is easier for whoever rolls out of the way", () => {
    expect(inWave([rolls], 4).lost).toBeLessThan(inWave([walksOnly], 4).lost)
  })
})
