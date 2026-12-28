import { describe, expect, it } from "vitest"
import {
  playFourDays,
  type FourDays,
  type KindId,
} from "@/scripts/count/fourDays"

/*
 * Bots play the first days, as people would who know the game: careful and clumsy ones, alone and
 * in twos. The long count of the same is in scripts/count/: `run.mjs first`. Each kind has a file
 * of its own, as it takes long.
 */

const sum = (game: FourDays, of: (day: FourDays["days"][number]) => number) =>
  game.days.reduce((all, day) => all + of(day), 0)

/** What has to be so of the first days as this kind plays them, alone and with another of it. */
export const testFirstDays = (kind: KindId) => {
  const games = ([1, 2] as const).map(
    (players) =>
      [players, playFourDays({ kind, players, seed: 3, days: 4 })] as const,
  )

  describe.each(games)(`the first days of a ${kind} kind of %d`, (_, game) => {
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

    it("have rooms open, and people in one of them, on the last evening too", () => {
      const last = game.days.at(-1)!
      expect(last.rooms).toBeGreaterThan(0)
      // However far behind they fell, the inn goes on.
      expect(last.guests + last.taken).toBeGreaterThan(0)
      expect(last.dark).toBeLessThan(last.steps)
    })

    it("leave the inn with light and good air for most of the time", () => {
      const steps = sum(game, ({ steps }) => steps)
      expect(sum(game, ({ dark }) => dark)).toBeLessThan(steps / 3)
      expect(sum(game, ({ badAir }) => badAir)).toBeLessThan(steps / 3)
    })
  })

  it("have something built, and a guest who falls ill, if not in each of them", () => {
    const days = games.flatMap(([, game]) => game.days)
    expect(days.flatMap(({ built }) => built)).not.toHaveLength(0)
    expect(days.flatMap(({ events }) => events)).toContain("fever")
  })
}
