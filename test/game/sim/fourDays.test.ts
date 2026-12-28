import { describe, expect, it } from "vitest"
import { playFourDays, type FourDays } from "@/scripts/count/fourDays"

/*
 * Bots play the first days, as people would who know the game: a careful one alone, and two clumsy
 * ones. The long count of the same is in scripts/count/: `run.mjs first`.
 */

const sum = (game: FourDays, of: (day: FourDays["days"][number]) => number) =>
  game.days.reduce((all, day) => all + of(day), 0)

describe.each([
  ["careful", 1],
  ["clumsy", 2],
] as const)("the first days of a %s kind of %d", (kind, players) => {
  const game = playFourDays({ kind, players, seed: 3, days: 4 })

  it("go by, each of them, with nobody stuck for good", () => {
    expect(game.days).toHaveLength(4)
    expect(game.stuck).toBeNull()
  })

  it("have them out for what the inn lacks, and home with some of it", () => {
    expect(sum(game, ({ trips }) => trips)).toBeGreaterThan(0)
    expect(sum(game, ({ brought }) => brought.length)).toBeGreaterThan(0)
  })

  it("have guests who come, and get a room", () => {
    expect(sum(game, ({ taken }) => taken)).toBeGreaterThan(0)
  })

  it("have something built of what was brought", () => {
    expect(sum(game, ({ built }) => built.length)).toBeGreaterThan(0)
  })

  it("have a guest fall ill, as every game is to", () => {
    expect(game.days.flatMap(({ events }) => events)).toContain("fever")
  })

  it("leave the inn with light and good air for most of the time", () => {
    const steps = sum(game, ({ steps }) => steps)
    expect(sum(game, ({ dark }) => dark)).toBeLessThan(steps / 3)
    expect(sum(game, ({ badAir }) => badAir)).toBeLessThan(steps / 3)
  })
})
