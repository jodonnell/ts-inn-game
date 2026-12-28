import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { amountFor, moneyOf, payWages, wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

const { wage, firstDay } = CONFIG.maid
const { markers } = inn.rooms["manager-room"]
const E: PlayerInput = { ...NO_INPUT, interactPressed: true }

/** The evening of a day, with this much money and both players by their beds. */
const evening = (money: number, ids = ["ann"], day = firstDay): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  const night = at(fridayNight(inn, { players: ids }), (day + 1) * DAY + 10)
  return {
    ...night,
    players: ids.map((id, index) => ({ id, place: places[index] })),
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: money, fullPrice: money },
        ...{ reasons: [], paidAt: 0 },
      },
    ],
  }
}
const step = (state: GameState, input: PlayerInput, id = "ann") => {
  const next = frozenTick(inn, state, { [id]: input })
  expect(stateOf(next, inn)).toBe(next)
  return next
}
/** Goes on until they can answer the page that is open. */
const ready = (state: GameState, id = "ann") => {
  let next = state
  while (askedOf(inn, next, id)?.choices.length === 0)
    next = step(next, NO_INPUT, id)
  return next
}
/** Goes to bed, until the report can be closed. */
const toReport = (state: GameState, id = "ann") => ready(step(state, E, id), id)
const GO_ON: PlayerInput = { ...NO_INPUT, choice: "goOn" }

describe("what the staff is paid", () => {
  it("is paid as the report is closed, which leads to the shop", () => {
    const open = toReport(evening(3 * wage))
    expect(askedOf(inn, open, "ann")?.choices).toEqual(["goOn"])
    expect(moneyOf(open)).toBe(3 * wage)
    const closed = step(open, GO_ON)
    expect(moneyOf(closed)).toBe(2 * wage)
    expect(wagesOf(closed, firstDay, CONFIG).due).toBe(0)
    expect(askedOf(inn, closed, "ann")?.line).toBe("shop")
    expect(isNight(closed)).toBe(false)
  })

  it("is paid once a day by the two of them, also if both do in the same step", () => {
    const open = toReport(toReport(evening(5 * wage, ["ann", "bob"])), "bob")
    const one = step(open, GO_ON)
    expect(moneyOf(step(one, GO_ON, "bob"))).toBe(4 * wage)
    const both = frozenTick(inn, open, { ann: GO_ON, bob: GO_ON })
    expect(moneyOf(both)).toBe(4 * wage)
  })

  it("is nothing on the first day, as Sally doesn't come, and the same on each after it", () => {
    expect(firstDay).toBe(1)
    const { due, pays } = wagesOf(evening(5 * wage), 0, CONFIG)
    expect({ due, pays }).toEqual({ due: 0, pays: 0 })
    expect(wagesOf(evening(5 * wage), firstDay, CONFIG)).toEqual({
      ...{ today: wage, before: 0, due: wage, pays: wage, left: 0 },
    })
  })

  it("is due the next evening if nobody has closed the report by the morning", () => {
    const open = toReport(evening(5 * wage))
    let state = at(open, (firstDay + 1) * DAY + CONFIG.bedtime.wakeAt - 1)
    while (state.players[0].inBed !== undefined) state = step(state, NO_INPUT)
    expect(moneyOf(state)).toBe(5 * wage)
    expect(wagesOf(state, firstDay + 1, CONFIG)).toMatchObject({
      ...{ before: wage, due: 2 * wage },
    })
  })

  it("is added to the next day's as far as there is no money for it", () => {
    const paid = payWages(evening(wage - 10), firstDay, CONFIG)
    expect(moneyOf(paid)).toBe(0)
    expect(payWages(paid, firstDay, CONFIG)).toEqual(paid)
    expect(wagesOf(paid, firstDay + 1, CONFIG)).toMatchObject({
      ...{ today: wage, before: 10, due: wage + 10 },
    })
  })
})

describe("what a guest pays for their stars", () => {
  const { least, most, ready } = CONFIG.stars
  const all = Array.from({ length: most - least + 1 }, (_, i) => least + i)
  const PRICE = 100
  const amounts = all.map((stars) => amountFor(PRICE, stars, CONFIG))

  it("is the full price for a room that was simply ready", () => {
    expect(amountFor(PRICE, ready, CONFIG)).toBe(PRICE)
  })

  it("is more for each star, and something for the fewest", () => {
    expect(amounts[0]).toBeGreaterThan(0)
    for (const [i, amount] of amounts.entries())
      if (i > 0) expect(amount).toBeGreaterThan(amounts[i - 1])
  })

  it("is whole, whatever the room and however long the stay", () => {
    for (const price of Object.values(CONFIG.roomPrices))
      for (const nights of [1, 2, 3])
        for (const stars of all) {
          const amount = amountFor(nights * price, stars, CONFIG)
          expect(Number.isInteger(amount)).toBe(true)
        }
  })
})

describe("an inn that grows", () => {
  const { roomPrices, wing, stars } = CONFIG
  const byPart = Object.entries(innWorld.wings!).map(([, { guestRooms }]) =>
    guestRooms.reduce((all, room) => all + roomPrices[room], 0),
  )

  it("has a wing pay for itself with one full night, even with two stars", () => {
    for (const price of byPart)
      expect(amountFor(price, stars.least + 1, CONFIG)).toBeGreaterThan(
        wing.price,
      )
  })

  it("has each new part bring more than the one before it", () => {
    for (const [i, price] of byPart.entries())
      if (i > 0) expect(price).toBeGreaterThan(byPart[i - 1])
  })
})
