import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { moneyOf, mortgageOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

const { perDay } = CONFIG.mortgage
const { markers } = inn.rooms["manager-room"]
const E: PlayerInput = { ...NO_INPUT, interactPressed: true }

/** The first evening, with this much money and both players by their beds. */
const evening = (money: number, ids = ["ann"]): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  const night = at(fridayNight(inn, { players: ids }), DAY + 10)
  return {
    ...night,
    players: ids.map((id, index) => ({ id, place: places[index] })),
    payments: [
      {
        ...{ guest: "pat", room: "room-1", amount: money, stars: 4 },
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

  it("takes what there is, and adds what is left to the next day's", () => {
    const money = perDay / 4
    const start = toMortgage(evening(money))
    expect(mortgageOf(start, 0, CONFIG)).toEqual({
      ...{ today: perDay, before: 0, due: perDay },
      ...{ pays: money, left: perDay - money },
    })
    const paid = pick(start, "payMortgage")
    expect(moneyOf(paid)).toBe(0)
    expect(mortgageOf(paid, 1, CONFIG)).toEqual({
      ...{ today: perDay, before: perDay - money },
      ...{ due: 2 * perDay - money, pays: 0, left: 2 * perDay - money },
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
