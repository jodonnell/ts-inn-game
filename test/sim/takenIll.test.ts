import { describe, expect, it } from "vitest"
import { isReason } from "@/src/sim/check/guests"
import { payBill } from "@/src/sim/checkingOut"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { fridayNight } from "./saturday"

/* Guests who were ill at the inn: what they think of it, and what they pay. */

const night = fridayNight(innWorld)
const leaves = night.guests.find(
  ({ room, checksOut }) => room !== null && checksOut === 1,
)!
const paidBy = (more: Partial<Guest>) => {
  const state: GameState = {
    ...{ ...night, innOwns: ["tipJar"] },
    guests: night.guests.map((each) =>
      each === leaves ? { ...each, ...more, plan: "checkOut" } : each,
    ),
  }
  return payBill(state, leaves.id, null, state.step, CONFIG).payments.at(-1)!
}
const others = paidBy({})

describe("a guest who has been taken away ill", () => {
  const paid = paidBy({ takenIll: true, adds: 20 })

  it("pays nothing at all, and thinks less of their stay", () => {
    expect(others.amount).toBeGreaterThan(0)
    expect(paid).toMatchObject({ amount: 0, fullPrice: 0 })
    expect(paid.stars).toBeLessThan(others.stars)
    expect(paid.reasons).toContain("takenIll")
    expect(paid.reasons.every(isReason)).toBe(true)
  })
})

it("is a better stay for who was ill and was nursed", () => {
  const paid = paidBy({ nursed: true })
  expect(paid.stars).toBeGreaterThan(others.stars)
  expect(paid.reasons).toContain("nursed")
  expect(paid.reasons.every(isReason)).toBe(true)
})
