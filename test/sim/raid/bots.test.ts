import { describe, expect, it } from "vitest"
import { careful, goOut, hasty, type Outcome } from "./bots"

/* How hard it is out there, by bots that go to the far end and back. Few games, as they take long. */

const SEEDS = [1, 8, 15, 22, 29, 36, 43, 50]
const sum = (games: readonly Outcome[], of: "lost" | "unforeseen") =>
  games.reduce((all, game) => all + game[of], 0)

describe("going out", () => {
  const [slow, quick] = [careful, hasty].map((bot) =>
    SEEDS.map((seed) => goOut(bot, seed)),
  )

  it("goes well for most who walk slowly and look about", () => {
    const home = slow.filter(({ won }) => won)
    expect(home.length).toBeGreaterThan(SEEDS.length * 0.7)
    expect(sum(slow, "lost") / SEEDS.length).toBeLessThan(3)
  })

  it("costs those far more who run through and shoot at everything", () => {
    expect(sum(quick, "lost")).toBeGreaterThan(1.5 * sum(slow, "lost"))
  })

  it("hardly ever hurts one by whom one had neither seen nor heard", () => {
    const [all, unforeseen] = (["lost", "unforeseen"] as const).map(
      (of) => sum(slow, of) + sum(quick, of),
    )
    expect(unforeseen).toBeLessThan(all / 10)
  })
})
