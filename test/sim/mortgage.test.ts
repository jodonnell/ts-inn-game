import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { weekdayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { GOODS } from "@/src/sim/goods"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import {
  amountFor,
  eveningBill,
  eveningsShort,
  moneyOf,
  mortgageOf,
  mortgageOn,
  payEvening,
  wagesOf,
} from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState } from "@/src/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

const { perDay, leaves } = CONFIG.mortgage
const { wage, firstDay } = CONFIG.maid
const { markers } = inn.rooms["manager-room"]
const E: PlayerInput = { ...NO_INPUT, interactPressed: true }

/** The evening of a day, with this much money and both players by their beds. */
const evening = (money: number, ids = ["ann"], day = 0): GameState => {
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
const playerIn = ({ players }: GameState, id = "ann") =>
  players.find((each) => each.id === id)!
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
const pick = (state: GameState, choice: string, id = "ann") =>
  step(ready(state, id), { ...NO_INPUT, choice }, id)
/** Goes to bed, and closes the report. */
const toMortgage = (state: GameState, id = "ann") =>
  pick(step(state, E, id), "goOn", id)

describe("the mortgage", () => {
  it("comes after the report, and holds the night up until it is paid", () => {
    const opened = toMortgage(evening(3 * perDay))
    expect(askedOf(inn, opened, "ann")?.line).toBe("mortgage")
    expect(isNight(opened)).toBe(false)
    expect(moneyOf(opened)).toBe(3 * perDay)
    const paid = pick(opened, "payMortgage")
    expect(moneyOf(paid)).toBe(2 * perDay)
    expect(mortgageOf(paid, 0, CONFIG).due).toBe(0)
    expect(askedOf(inn, paid, "ann")?.line).not.toBe("mortgage")
  })

  it("isn't paid by a press that comes too soon, or was for the report", () => {
    const opened = toMortgage(evening(3 * perDay))
    expect(askedOf(inn, opened, "ann")?.choices).toEqual([])
    const soon = step(opened, { ...NO_INPUT, choice: "payMortgage" })
    const other = pick(opened, "goOn")
    for (const state of [soon, other, step(opened, E)]) {
      expect(moneyOf(state)).toBe(3 * perDay)
      expect(askedOf(inn, state, "ann")?.line).toBe("mortgage")
    }
  })

  it("leaves enough to repair a room that the storm has closed, and less than a day costs", () => {
    expect(leaves).toBeGreaterThanOrEqual(Math.max(...CONFIG.repair.prices))
    expect(leaves).toBeLessThan(perDay)
  })

  it("takes all but what it leaves the inn from who can't pay it all", () => {
    const start = toMortgage(evening(perDay - 1))
    expect(mortgageOf(start, 0, CONFIG)).toMatchObject({
      ...{ pays: perDay - 1 - leaves, left: leaves + 1 },
    })
    const paid = pick(start, "payMortgage")
    expect(moneyOf(paid)).toBe(leaves)
    // Nor does it take more from who comes to it later
    expect(moneyOf(payEvening(paid, 0, CONFIG))).toBe(leaves)
    expect(eveningsShort(paid, 0, CONFIG)).toBe(1)
  })

  it("is paid with what the bank's valuer has added to it that day", () => {
    const more = CONFIG.valuer.perGood
    const valued = { 0: [GOODS[0].id] }
    const start = toMortgage({ ...evening(perDay + more), valued })
    expect(mortgageOf(start, 0, CONFIG).due).toBe(perDay + more)
    const paid = pick(start, "payMortgage")
    expect(mortgageOf(paid, 0, CONFIG).due).toBe(0)
    expect(moneyOf(paid)).toBe(0)
  })

  it("takes the last of the money for all that is due", () => {
    expect(moneyOf(pick(toMortgage(evening(perDay)), "payMortgage"))).toBe(0)
  })

  it("takes nothing from who has less, and adds it all to the next day's", () => {
    const money = Math.floor(leaves / 2)
    const start = toMortgage(evening(money))
    expect(mortgageOf(start, 0, CONFIG)).toEqual({
      ...{ today: perDay, before: 0, due: perDay },
      ...{ pays: 0, left: perDay },
    })
    const paid = pick(start, "payMortgage")
    expect(moneyOf(paid)).toBe(money)
    expect(mortgageOf(paid, 1, CONFIG)).toEqual({
      ...{ today: perDay, before: perDay },
      ...{ due: 2 * perDay, pays: 0, left: 2 * perDay },
    })
  })

  it("lets who has no money go on", () => {
    const paid = pick(toMortgage(evening(0)), "payMortgage")
    expect(moneyOf(paid)).toBe(0)
    expect(askedOf(inn, paid, "ann")?.line).not.toBe("mortgage")
  })

  it("is paid once a day by the two of them", () => {
    const start = evening(5 * perDay, ["ann", "bob"])
    const one = pick(toMortgage(start), "payMortgage")
    const both = pick(toMortgage(one, "bob"), "payMortgage", "bob")
    expect(moneyOf(both)).toBe(4 * perDay)
  })

  it("is paid once a day also if both pay in the same step", () => {
    const start = evening(5 * perDay, ["ann", "bob"])
    const open = toMortgage(toMortgage(start), "bob")
    const pay = { ...NO_INPUT, choice: "payMortgage" }
    const both = frozenTick(inn, ready(ready(open), "bob"), {
      ...{ ann: pay, bob: pay },
    })
    expect(moneyOf(both)).toBe(4 * perDay)
  })

  it("is due the next evening if nobody has paid it by the morning", () => {
    const opened = toMortgage(evening(5 * perDay))
    const last = at(opened, DAY + CONFIG.bedtime.wakeAt - 1)
    let state = last
    while (playerIn(state).inBed !== undefined) state = step(state, NO_INPUT)
    expect(playerIn(state)).toStrictEqual({
      ...{ id: "ann", place: markers["by-bed"] },
    })
    expect(mortgageOf(state, 1, CONFIG)).toMatchObject({
      ...{ before: perDay, due: 2 * perDay },
    })
  })

  it("stays open for who is away for a moment", () => {
    const opened = toMortgage(evening(perDay, ["ann", "bob"]))
    const away = step(opened, { ...NO_INPUT, away: "briefly" })
    const back = step(away, NO_INPUT)
    expect(askedOf(inn, back, "ann")?.line).toBe("mortgage")
  })
})

describe("the mortgage from day to day", () => {
  const { climbs, climbsFrom } = CONFIG.mortgage
  const days = Array.from({ length: climbsFrom + 4 }, (_, day) => day)
  const rich = evening(100 * perDay)

  it("is the same until Sunday, and climbs by as much each day from then on", () => {
    expect(weekdayOf(climbsFrom)).toBe("sunday")
    const each = days.map((day) => mortgageOf(rich, day, CONFIG).today)
    for (const [day, today] of each.entries())
      if (day < climbsFrom) expect(today).toBe(perDay)
      else expect(today).toBe(each[day - 1] + climbs)
  })

  it("adds up to what each day cost, for who has paid nothing", () => {
    let before = 0
    for (const day of days) {
      const bill = mortgageOf(evening(0), day, CONFIG)
      expect(bill).toMatchObject({ before, due: before + bill.today })
      before = bill.due
    }
  })

  it("leaves nothing due for who pays all of it each evening", () => {
    let state = rich
    for (const day of days) {
      const { today } = mortgageOf(state, day, CONFIG)
      const paid = payEvening(state, day, CONFIG)
      expect(paid.spent.mortgage).toBe(state.spent.mortgage + today)
      expect(mortgageOf(paid, day, CONFIG).due).toBe(0)
      state = paid
    }
  })

  it.each([[["ann"]], [["ann", "bob"]]])(
    "is paid once by %j on a day on which it has climbed",
    (ids) => {
      const { spent } = payEvening(rich, climbsFrom - 1, CONFIG)
      let state: GameState = {
        ...evening(100 * perDay, ids, climbsFrom),
        spent,
      }
      for (const id of ids)
        state = pick(toMortgage(state, id), "payMortgage", id)
      expect(state.spent.mortgage - spent.mortgage).toBe(perDay + climbs)
    },
  )
})

describe.each([[["ann"]], [["ann", "bob"]]])(
  "on how many evenings in a row %j can't pay all of it",
  (ids) => {
    /** The evening of a day with so much money in all, after the last one, if any. */
    const next = (day: number, money: number, last?: GameState): GameState => ({
      ...evening(money, ids, day),
      ...(last && { spent: last.spent, paidUp: last.paidUp }),
    })
    const short = (state: GameState, day: number) =>
      eveningsShort(state, day, CONFIG)
    /** All have the page open at once, and pay one after another. */
    const paidBy = (state: GameState, day: number, count: number) => {
      let now = ids.reduce((open, id) => toMortgage(open, id), state)
      for (const id of ids) {
        expect(short(now, day)).toBe(count)
        now = pick(now, "payMortgage", id)
      }
      expect(short(now, day)).toBe(count)
      return now
    }

    it("counts each evening once, whoever pays first", () => {
      let state: GameState | undefined
      for (const day of [0, 1, 2, 3])
        state = paidBy(next(day, perDay / 2, state), day, day + 1)
    })

    it("starts again once all is paid", () => {
      const first = paidBy(next(0, 0), 0, 1)
      const second = paidBy(next(1, 0, first), 1, 2)
      const all = paidBy(next(2, 100 * perDay, second), 2, 0)
      const spent = all.spent.mortgage + all.spent.wages
      paidBy(next(3, spent, all), 3, 1)
    })

    it("counts one on which nobody closes the bill, as the bank got nothing", () => {
      const open = toMortgage(next(0, 0), ids[0])
      expect(short(open, 0)).toBe(1)
      paidBy(next(1, 0, open), 1, 2)
    })

    it("goes by what the bank gets, after Sally", () => {
      const { spent, paidUp } = paidBy(next(0, perDay), 0, 0)
      const before = { ...next(firstDay, 2 * perDay), spent, paidUp }
      expect(firstDay).toBe(1)
      expect(short(before, firstDay)).toBe(1)
      const enough = { ...next(firstDay, 2 * perDay + wage), spent, paidUp }
      expect(short(enough, firstDay)).toBe(0)
    })
  },
)

it("starts again too if what was missing comes in before the other goes to bed", () => {
  const start = evening(perDay / 2, ["ann", "bob"])
  const one = pick(toMortgage(start), "payMortgage")
  expect(eveningsShort(one, 0, CONFIG)).toBe(1)
  const [paid] = one.payments
  const late = { ...one, payments: [paid, { ...paid, guest: "kim" }] }
  const both = pick(toMortgage(late, "bob"), "payMortgage", "bob")
  expect(eveningsShort(both, 0, CONFIG)).toBe(0)
  const { spent, paidUp } = both
  const next = { ...evening(perDay, ["ann", "bob"], 1), spent, paidUp }
  expect(eveningsShort(next, 1, CONFIG)).toBe(1)
})

describe("what Sally is paid", () => {
  /** An evening with so much money, on which all from before has been paid. */
  const onDay = (day: number, money: number) => ({
    ...evening(perDay * day + money),
    spent: { mortgage: perDay * day, shop: 0, wages: 0 },
  })

  it("is nothing on the first day, as she doesn't come", () => {
    expect(firstDay).toBe(1)
    const { due, pays } = wagesOf(onDay(0, 5 * perDay), 0, CONFIG)
    expect({ due, pays }).toEqual({ due: 0, pays: 0 })
  })

  it("is the same on each day after that", () => {
    const state = onDay(firstDay, 5 * perDay)
    expect(wagesOf(state, firstDay, CONFIG)).toEqual({
      ...{ today: wage, before: 0, due: wage, pays: wage, left: 0 },
    })
  })

  it("is paid along with the mortgage, once", () => {
    const state = onDay(firstDay, 5 * perDay)
    const paid = payEvening(state, firstDay, CONFIG)
    expect(moneyOf(paid)).toBe(4 * perDay - wage)
    expect(payEvening(paid, firstDay, CONFIG)).toEqual(paid)
  })

  it("makes one bill with the mortgage, of which all is paid but what the bank leaves", () => {
    const money = wage + leaves + 5
    const state = onDay(firstDay, money)
    expect(eveningBill(state, firstDay, CONFIG)).toEqual({
      ...{ today: wage + perDay, before: 0, due: wage + perDay },
      ...{ pays: wage + 5, left: perDay - 5 },
    })
  })

  it("comes before the mortgage if there isn't enough for both", () => {
    const money = wage + leaves + 5
    const paid = payEvening(onDay(firstDay, money), firstDay, CONFIG)
    expect(moneyOf(paid)).toBe(leaves)
    expect(wagesOf(paid, firstDay, CONFIG).due).toBe(0)
    expect(mortgageOf(paid, firstDay, CONFIG).due).toBe(perDay - 5)
  })

  it("is added to the next day's as far as there is no money for it", () => {
    const paid = payEvening(onDay(firstDay, wage - 10), firstDay, CONFIG)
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
  const oneNight = Object.values(roomPrices).reduce((all, each) => all + each)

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

  it("isn't outgrown by its mortgage in four weeks", () => {
    expect(mortgageOn(4 * 7 - 1, CONFIG)).toBeLessThan(oneNight / 3)
  })
})
