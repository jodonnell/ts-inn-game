import { expect, it } from "vitest"
import { payBill } from "@/src/sim/checkingOut"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { amountFor, sumOf, tipFor } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { fridayNight } from "./saturday"
import { guestOf, withGuest } from "./states"

/*
 * The tip jar on the front desk, once the inn has bought it: see money.ts.
 */

const { tip } = CONFIG.innShop.tipJar
const night = fridayNight(world)
const { id, room } = night.guests.find(({ wasHere }) => wasHere)!
/** One change for each number of stars from the most down, and the least. */
const PLEASED: Partial<Guest> = { madeUp: true }
const CONTENT: Partial<Guest> = {}
const BOTHERED: Partial<Guest> = { ignored: true }

/** What they have paid once they check out, with the jar on the desk or not. */
const paidBy = (change: Partial<Guest>, hasJar: boolean) => {
  const { doing: _, abed: __, alarm: ___, ...guest } = guestOf(night, id)
  void [_, __, ___]
  const up: Guest = {
    ...{ ...guest, ...change, plan: "checkOut", place: world.desk },
    tired: { ...guest.tired, isFalling: false },
  }
  const innOwns = hasJar ? (["tipJar"] as const) : []
  const start: GameState = {
    ...{ ...night, innOwns },
    guests: night.guests.map((each) => (each.id === id ? up : each)),
  }
  const paid = payBill(start, id, null, start.step, CONFIG)
  expect(stateOf(paid, world)).toBe(paid)
  return { state: paid, payment: paid.payments[0] }
}

it("gets a tip from who gives 5 stars, on top of what they pay", () => {
  const { payment, state } = paidBy(PLEASED, true)
  const { stars, fullPrice, amount } = payment
  expect(stars).toBe(CONFIG.stars.most)
  expect(tip).toBeGreaterThan(0)
  expect(amount).toBe(amountFor(fullPrice, stars, CONFIG) + tip)
  expect(sumOf(state.payments)).toBe(amount)
  expect(payment.room).toBe(room)
})

it.each([CONTENT, BOTHERED])("gets nothing from anybody else: %o", (change) => {
  expect(paidBy(change, true).payment).toEqual(paidBy(change, false).payment)
})

it("has nobody tip where there is none", () => {
  const { fullPrice, stars, amount } = paidBy(PLEASED, false).payment
  expect(amount).toBe(amountFor(fullPrice, stars, CONFIG))
  expect(tipFor({ innOwns: [] }, stars, CONFIG)).toBe(0)
})

it("takes no payment with a tip that nobody can have left", () => {
  const { state, payment } = paidBy(PLEASED, true)
  const read = (change: Partial<GameState>, more = 0) =>
    stateOf(
      {
        ...{ ...state, ...change },
        payments: [{ ...payment, amount: payment.amount + more }],
      },
      world,
    )
  expect(read({})).not.toBeNull()
  // One from before the jar was there
  expect(read({}, -tip)).not.toBeNull()
  expect(read({ innOwns: [] })).toBeNull()
  expect(read({}, 1)).toBeNull()
  const content = paidBy(CONTENT, true)
  const [only] = content.state.payments
  const tipped = { ...only, amount: only.amount + tip }
  expect(stateOf({ ...content.state, payments: [tipped] }, world)).toBeNull()
  // It is about nobody who stays.
  expect(withGuest(state, id, {}).guests).toHaveLength(night.guests.length)
})
