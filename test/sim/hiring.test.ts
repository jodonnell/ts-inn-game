import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { hirePayOn, isHiredOn } from "@/src/sim/hiring"
import { NO_INPUT } from "@/src/shared/sim/input"
import { eveningBill, moneyOf, payEvening, wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

const { wage, firstDay } = CONFIG.maid
const { perDay } = CONFIG.handyman
const { markers } = inn.rooms["manager-room"]
const IDS = ["ann", "bob"]
const HIRE = { ...NO_INPUT, choice: "lyle" }
const LET_GO = { ...NO_INPUT, choice: "end:lyle" }

const step = (state: GameState, inputs: Parameters<typeof frozenTick>[2]) => {
  const next = frozenTick(inn, state, inputs)
  expect(stateOf(next, inn)).toBe(next)
  return next
}

/** All of these in the shop on the evening of a day, with this much money. */
const shopping = (
  day: number,
  ids: readonly string[] = ["ann"],
  money = 0,
): GameState => ({
  ...at(fridayNight(inn), (day + 1) * DAY + 10),
  payments: [
    {
      ...{ guest: "pat", room: "room-1", stars: 4 },
      ...{ amount: money, fullPrice: money, reasons: [], paidAt: 0 },
    },
  ],
  players: ids.map((id, index) => ({
    place: [markers["by-bed"], markers["by-daybed"]][index],
    ...{ id, inBed: day, page: "shop", reads: 0 },
  })),
})
const choicesOf = (state: GameState, id = "ann") =>
  askedOf(inn, state, id)?.choices ?? []
/** The same shop on the evening of a later day. */
const later = (state: GameState, day: number): GameState => ({
  ...at(state, (day + 1) * DAY + 10),
  players: state.players.map((each) => ({ ...each, inBed: day, reads: 0 })),
})
const wagesOn = (state: GameState, day: number) =>
  wagesOf({ ...state, payments: [] }, day, CONFIG).today

describe("hiring the handyman in the shop", () => {
  it("is on offer from Saturday evening on", () => {
    const early = shopping(firstDay - 1)
    expect(choicesOf(early)).not.toContain("lyle")
    expect(step(early, { ann: HIRE }).handyman).toBeUndefined()
    expect(choicesOf(shopping(firstDay))).toContain("lyle")
  })

  it.each([[["ann"]], [IDS]])(
    "costs %j nothing at once, and his pay on each day from the next on",
    (ids) => {
      const start = shopping(firstDay, ids)
      const hired = step(start, { [ids.at(-1)!]: HIRE })
      expect(moneyOf(hired)).toBe(moneyOf(start))
      expect(isHiredOn(hired, firstDay)).toBe(false)
      expect(wagesOn(hired, firstDay)).toBe(wage)
      for (const days of [1, 2, 5]) {
        expect(isHiredOn(hired, firstDay + days)).toBe(true)
        expect(hirePayOn(hired, firstDay + days, CONFIG)).toBe(perDay)
        expect(wagesOn(hired, firstDay + days)).toBe(wage + perDay)
      }
    },
  )

  it("can be taken back on a later evening, by either, from the next day on", () => {
    const day = firstDay + 1
    const start = later(step(shopping(firstDay, IDS), { ann: HIRE }), day)
    for (const id of IDS) {
      expect(choicesOf(start, id)).toContain("end:lyle")
      expect(choicesOf(start, id)).not.toContain("lyle")
      const back = step(start, { [id]: LET_GO })
      expect(wagesOn(back, day)).toBe(wage + perDay)
      expect(wagesOn(back, day + 1)).toBe(wage)
      expect(choicesOf(later(back, day), id)).toContain("lyle")
    }
  })

  it("is as if nothing had been if he is let go on the same evening", () => {
    const hired = later(step(shopping(firstDay), { ann: HIRE }), firstDay)
    const back = step(hired, { ann: LET_GO })
    for (const days of [0, 1, 2])
      expect(isHiredOn(back, firstDay + days)).toBe(false)
  })

  it("is done once by two who press at the same moment, and holds both back", () => {
    const both = step(shopping(firstDay, IDS), { ann: HIRE, bob: HIRE })
    expect(isHiredOn(both, firstDay + 1)).toBe(true)
    for (const id of IDS) expect(choicesOf(both, id)).toEqual([])
  })

  it("adds up on the bill, however late it is paid", () => {
    const hired = step(shopping(firstDay, ["ann"]), { ann: HIRE })
    const day = firstDay + 2
    const bill = wagesOf(hired, day, CONFIG)
    expect(bill.today).toBe(wage + perDay)
    expect(bill.due).toBe(3 * wage + 2 * perDay)
    const { due } = eveningBill(hired, day, CONFIG)
    const [paid] = hired.payments
    const rich = {
      ...hired,
      payments: [{ ...paid, amount: due, fullPrice: due }],
    }
    expect(payEvening(rich, day, CONFIG).spent.wages).toBe(bill.due)
  })

  it("draws nothing that anything else goes by", () => {
    const start = shopping(firstDay)
    const [hired, not] = [HIRE, NO_INPUT].map((ann) => step(start, { ann }))
    expect(hired.random).toBe(not.random)
    expect(hired.maid).toEqual(not.maid)
  })
})
