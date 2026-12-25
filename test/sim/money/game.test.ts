import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { innWorld as inn } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { HOUR } from "../saturday"
import { emptyInn } from "../sallysDay"
import { given, playEvenings, type Evening } from "./game"

const SATURDAY = 1

/** An inn with nobody in it but its player, on the evening of a day. */
const evening = (day = SATURDAY): GameState => emptyInn(day, 20 * HOUR)
const rich = (state: GameState): GameState => ({
  ...state,
  payments: [
    {
      ...{ guest: "x", room: "room-1", fullPrice: 2000, amount: 1000 },
      ...{ stars: 2, reasons: ["sawCobwebs"], paidAt: state.step },
    },
  ],
})
const DAY_SECONDS = CONFIG.stepsPerDay / CONFIG.stepsPerSecond
const NOTHING = { buys: [], from: SATURDAY } as const

const played = playEvenings(rich(evening()), {
  ...{ level: "careless", seed: 1, plan: NOTHING, until: SATURDAY + 1 },
})

describe("a game that is counted", () => {
  it("tells of each evening once the bill is paid", () => {
    const [saturday, sunday] = played.evenings
    expect(played.evenings).toHaveLength(2)
    expect(saturday).toMatchObject({
      ...{ day: SATURDAY, taken: 1000, fullPrice: 2000, owed: 0 },
      ...{ stars: [2], reasons: ["sawCobwebs"], bought: [] },
    } satisfies Partial<Evening>)
    const { perDay } = CONFIG.mortgage
    expect(saturday.money).toBe(1000 - 2 * perDay - CONFIG.maid.wage)
    expect(sunday.day).toBe(SATURDAY + 1)
    expect(sunday.money).toBeLessThan(saturday.money)
  })

  it("tells how long its player had nothing to do, and how often they made coffee", () => {
    const [saturday, sunday] = played.evenings
    // It began in the evening, and only what is by day counts.
    expect(saturday.idle).toBe(0)
    expect(sunday.idle).toBeGreaterThan(60)
    expect(sunday.idle).toBeLessThan((14 / 24) * DAY_SECONDS)
    expect([saturday.pots, sunday.pots]).toEqual([0, 1])
  })

  it("goes on from an evening just as it would have, whatever is bought then", () => {
    const again = playEvenings(played.shops[0], {
      ...{ level: "careless", seed: 1, plan: NOTHING, until: SATURDAY + 1 },
    })
    expect(again.evenings).toEqual(played.evenings)
  })

  it("tells what was bought, from that evening on, and what is owed", () => {
    const { evenings } = playEvenings(played.shops[0], {
      ...{ level: "careless", seed: 1, until: SATURDAY + 1 },
      plan: { buys: ["bigCoffeeMachine"], from: SATURDAY },
    })
    expect(evenings.map(({ bought }) => bought)).toEqual([
      ["bigCoffeeMachine"],
      [],
    ])
    const { price } = CONFIG.innShop.bigCoffeeMachine
    expect(played.evenings[1].money - evenings[1].money).toBe(price)
  })
})

describe("what is given for nothing", () => {
  const shut = Object.keys(inn.guestRooms).filter(
    (room) => inn.guestRooms[room].closesOn !== undefined,
  )
  const closed: GameState = {
    ...{ ...evening(), closedRooms: shut },
    stormHit: Object.fromEntries(shut.map((room) => [room, 0])),
  }

  it.each([
    ["one room", { rooms: 1 }],
    ["all rooms", { rooms: shut.length }],
    ["a coffee machine", { inn: ["bigCoffeeMachine"] }],
    ["shoes", { own: ["runningShoes"] }],
    ["full days and coffee", { extras: ["fullDays", "coffeeBreaks"] }],
    ["an inn that isn't run down", { mended: true }],
  ] as const)("is a state that the game takes: %s", (_, gift) => {
    const state = given(inn, closed, gift, SATURDAY)
    expect(stateOf(state, inn)).toBe(state)
    expect(state).not.toEqual(closed)
    expect(state.spent).toEqual(closed.spent)
  })

  it("is money up to an amount, and none if there is more", () => {
    const state = given(inn, closed, { money: 250 }, SATURDAY)
    expect(moneyOf(state)).toBe(250)
    expect(stateOf(state, inn)).toBe(state)
    expect(moneyOf(given(inn, state, { money: 100 }, SATURDAY))).toBe(250)
  })

  it("opens the rooms as the next day begins", () => {
    const state = given(inn, closed, { rooms: 1 }, SATURDAY)
    expect(Object.values(state.reopensOn)).toEqual([SATURDAY + 1])
  })
})
