import { describe, expect, it } from "vitest"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { moneyOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState, Player } from "@/src/sim/state"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight } from "./saturday"

const { price, percentFaster } = CONFIG.shop.runningShoes
const { markers } = inn.rooms["manager-room"]
const BUY = { ...NO_INPUT, choice: "runningShoes" }

/** The first evening, with everybody in the shop and this much money. */
const shopping = (money: number, ids = ["ann"], reads = 0): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  const night = at(fridayNight(inn, { players: ids }), DAY + 10)
  return {
    ...night,
    players: ids.map((id, index) => ({
      ...{ id, place: places[index], inBed: 0, page: "shop", reads },
    })),
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: money, fullPrice: money },
        ...{ reasons: [], paidAt: 0 },
      },
    ],
  }
}
const step = (
  state: GameState,
  inputs: Readonly<Record<string, PlayerInput>>,
) => {
  const next = frozenTick(inn, state, inputs)
  expect(stateOf(next, inn)).toBe(next)
  return next
}
const askedIn = (state: GameState, id = "ann") => askedOf(inn, state, id)
const ownedIn = ({ players }: GameState) => players.map(({ owns }) => owns)

describe("the shop", () => {
  it("comes after the mortgage, and holds the night up until they leave", () => {
    const start = shopping(1000)
    const players = start.players.map((each): Player => ({
      ...{ ...each, page: "mortgage" },
    }))
    const came = step(
      { ...start, players },
      { ann: { ...NO_INPUT, choice: "payMortgage" } },
    )
    expect(askedIn(came)).toEqual({ line: "shop", choices: [] })
    expect(isNight(came)).toBe(false)
    let open = came
    while (askedIn(open)?.choices.length === 0) open = step(open, {})
    const left = step(open, { ann: { ...NO_INPUT, choice: "goodNight" } })
    expect(askedIn(left)).toBeNull()
    expect(isNight(left)).toBe(true)
  })

  it("sells running shoes once to each, and has leaving marked first", () => {
    const start = shopping(3 * price)
    expect(askedIn(start)?.choices).toEqual(["goodNight", "runningShoes"])
    const bought = step(start, { ann: BUY })
    expect(ownedIn(bought)).toEqual([["runningShoes"]])
    expect(moneyOf(bought)).toBe(2 * price)
    expect(askedIn(bought)).toEqual({ line: "shop", choices: ["goodNight"] })
    expect(moneyOf(step(bought, { ann: BUY }))).toBe(2 * price)
  })

  it("sells nothing there isn't the money for, nor before it has opened", () => {
    const poor = shopping(price - 1)
    expect(askedIn(poor)?.choices).toEqual(["goodNight"])
    expect(ownedIn(step(poor, { ann: BUY }))).toEqual([undefined])
    const early = shopping(price, ["ann"], 3)
    expect(ownedIn(step(early, { ann: BUY }))).toEqual([undefined])
  })

  it("sells to the first of two if there is only enough for one", () => {
    const both = { ann: BUY, bob: BUY }
    const one = step(shopping(price, ["ann", "bob"]), both)
    expect(ownedIn(one)).toEqual([["runningShoes"], undefined])
    expect(moneyOf(one)).toBe(0)
    const two = step(shopping(2 * price, ["ann", "bob"]), both)
    expect(ownedIn(two)).toEqual([["runningShoes"], ["runningShoes"]])
  })

  it("leaves them what they have bought overnight, and however long they are away", () => {
    let state = step(shopping(price), { ann: BUY })
    state = step(state, { ann: { ...NO_INPUT, choice: "goodNight" } })
    while (state.players[0].inBed !== undefined) state = step(state, {})
    expect(ownedIn(state)).toEqual([["runningShoes"]])
    for (const away of ["briefly", "forGood"] as const)
      state = step(state, { ann: { ...NO_INPUT, away } })
    expect(ownedIn(step(state, {}))).toEqual([["runningShoes"]])
  })
})

describe("running shoes", () => {
  const place = inn.rooms.hallway.markers["room-2-door"]
  /** How far a step takes somebody there. */
  const cameIn = (owns: Player["owns"], input: Partial<PlayerInput>) => {
    const night = fridayNight(inn, { players: ["ann"] })
    const ann = { id: "ann", place, ...(owns && { owns }) }
    const [next] = frozenTick(
      inn,
      { ...night, players: [ann], guests: [] },
      { ann: { ...NO_INPUT, moveX: 1, ...input } },
    ).players
    return Math.hypot(next.place.x - place.x, next.place.y - place.y)
  }

  it.each<[string, Partial<PlayerInput>]>([
    ["walk", {}],
    ["run", { runs: true }],
  ])("have who wears them %s that much faster", (_, input) => {
    const usual = cameIn(undefined, input)
    expect(cameIn(["runningShoes"], input) / usual).toBeCloseTo(
      ...([1 + percentFaster / 100, 2] as const),
    )
  })
})
