import { expect, it } from "vitest"
import { twitchOf } from "@/src/outside/combat/render/yard/sleeping"

const STEPS = 3000

it("has who sleeps at a table twitch now and then, shortly, and each at another time", () => {
  const twitches = (who: number) =>
    Array.from({ length: STEPS }, (_, step) => twitchOf(step, who))
  const some = twitches(1)
  const moves = some.filter((by) => Math.abs(by) > 0.02).length
  expect(moves).toBeGreaterThan(5)
  expect(moves).toBeLessThan(STEPS / 10)
  expect(Math.max(...some.map(Math.abs))).toBeLessThan(0.4)
  expect(twitches(2)).not.toEqual(some)
})
