import { expect, it } from "vitest"
import { moneyOf, withCost } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

const game = createGame(world, { seed: 1, players: ["ann"] })

it("takes what something costs at once, and never leaves less than nothing", () => {
  const inn = { ...game, takenBefore: 100 }
  expect(moneyOf(withCost(inn, 30))).toBe(70)
  expect(moneyOf(withCost(inn, 300))).toBe(0)
  expect(withCost(inn, 0)).toBe(inn)
  expect(withCost({ ...inn, takenBefore: 0 }, 30).spent).toEqual(inn.spent)
})
