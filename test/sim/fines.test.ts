import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { fineOf, moneyOf, mortgageOf, payEvening } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import { hasCertificate } from "@/src/sim/inspector"
import type { GameState, Inspection } from "@/src/sim/state"
import { at, DAY, fridayNight, HOUR } from "./saturday"

const day = CONFIG.troubles.fromDay
const inspection = (fine: number): Inspection => ({
  ...{ day, at: 5, fine },
  found: fine > 0 ? { mud: 3 } : {},
})
const evening = (
  inspections: readonly Inspection[],
  amount: number,
): GameState => {
  const night = at(fridayNight(world), day * DAY + 20 * HOUR)
  const [room] = Object.keys(world.guestRooms)
  const paid = {
    ...{ guest: "somebody", room, amount, fullPrice: amount },
    ...{ stars: 4, reasons: [], paidAt: 1 },
  }
  const maid = { ...night.maid, day }
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => [room, "rack" as const]),
  )
  const empty = { ...night, maid, guests: [], keys }
  return { ...empty, inspections, payments: [paid] }
}

describe("the fine of the inspector", () => {
  it("is on that evening's bill, and paid with it, ahead of the bank", () => {
    const rich = evening([inspection(30)], 5000)
    expect(fineOf(rich, day, CONFIG)).toMatchObject({ today: 30, pays: 30 })
    expect(fineOf(rich, day - 1, CONFIG).due).toBe(0)
    expect(stateOf(rich, world)).toBe(rich)
    const none = evening([], 5000)
    const paid = payEvening(rich, day, CONFIG)
    expect(moneyOf(paid)).toBe(moneyOf(payEvening(none, day, CONFIG)) - 30)
    expect(stateOf(paid, world)).toBe(paid)
    // Nobody pays it twice.
    expect(fineOf(paid, day, CONFIG).due).toBe(0)
  })

  it("is never more than there is, and the rest is due the next day", () => {
    const money = CONFIG.mortgage.leaves + 100
    const poor = {
      ...evening([inspection(30)], money),
      extras: evening([], 0).extras,
    }
    const before = mortgageOf(evening([], money), day, CONFIG).pays
    expect(mortgageOf(poor, day, CONFIG).pays).toBeLessThan(before)
    const broke = evening([inspection(30)], 0)
    expect(fineOf(broke, day, CONFIG)).toMatchObject({ pays: 0, left: 30 })
    const paid = payEvening(broke, day, CONFIG)
    expect(moneyOf(paid)).toBe(0)
    expect(fineOf(paid, day + 1, CONFIG)).toMatchObject({
      before: 30,
      today: 0,
    })
  })
})

describe("the certificate", () => {
  it("is had as long as the last inspection was passed", () => {
    expect(hasCertificate({ inspections: [] })).toBe(false)
    expect(hasCertificate({ inspections: [inspection(0)] })).toBe(true)
    expect(
      hasCertificate({ inspections: [inspection(0), inspection(30)] }),
    ).toBe(false)
  })
})
