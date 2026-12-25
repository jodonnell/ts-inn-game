import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { NO_INPUT } from "@/src/sim/input"
import { isRubbish, thingOf } from "@/src/sim/litter"
import { moneyOf } from "@/src/sim/money"
import { dayReportOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { WRAPPERS } from "@/src/sim/snacks"
import { createGame, type GameState, type Guest } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * The vending machine in the hallway, once the inn has bought it: see snacks.ts.
 */

const { sells, percent, price } = CONFIG.innShop.vendingMachine
const DAY = 1
const NOON = DAY * 24 * HOUR + 12 * HOUR
/** At the far end of the hallway */
const ROOM = "room-5"

/** In which everybody who comes by the machine buys something, or nobody. */
const buying = (percent: number): Config => ({
  ...CONFIG,
  innShop: {
    ...CONFIG.innShop,
    vendingMachine: { ...CONFIG.innShop.vendingMachine, percent },
  },
})
const ALWAYS = buying(100)

/** At noon, with a guest in the lobby on their way back to their room. */
const passing = (
  change: Partial<Guest> = {},
  more: Partial<GameState> = {},
): GameState => {
  const start = emptyInn(DAY, 12 * HOUR)
  const {
    doing: _,
    craving: __,
    ...sleeper
  } = createGame(world, {
    ...{ seed: 1, players: [] },
  }).guests.find(({ wasHere }) => wasHere)!
  void [_, __]
  const guest: Guest = {
    ...{ ...outOfBed(onlyResting(sleeper)), id: "pat", plan: "comeBack" },
    room: ROOM,
    ...{ cameOn: 0, checksOut: 3, decided: DAY, walked: true },
    ...{ ...awakeSince(NOON), restless: { ...atEase.restless, at: NOON } },
    place: world.rooms.lobby.markers["hallway-door"],
    ...change,
  }
  return {
    ...{ ...start, innOwns: ["vendingMachine"], guests: [guest] },
    maid: { ...start.maid, day: DAY },
    keys: { ...start.keys, [ROOM]: { kind: "guest", id: "pat" } },
    players: [
      { id: "ann", place: world.guestRooms["room-1"].guestDestination },
    ],
    phone: { ...start.phone, day: DAY, calls: [] },
    ...more,
  }
}
const step = (state: GameState, config: Config) => {
  const next = frozenTick(world, state, {}, config)
  expect(stateOf(next, world, config)).toBe(next)
  return next
}
const play = (start: GameState, config = ALWAYS, seconds = 30) => {
  const states = [start]
  for (let i = 0; i < seconds * CONFIG.stepsPerSecond; i += 1)
    states.push(step(states.at(-1)!, config))
  return states
}
const wrappersOn = ({ litter }: GameState) =>
  WRAPPERS.filter((id) => litter[id].kind === "floor")

describe("a guest who walks past the vending machine", () => {
  const states = play(passing())
  const last = states.at(-1)!

  it("buys a snack, which the inn earns, and says so", () => {
    const bought = states.find((state) => moneyOf(state) > 0)!
    expect(moneyOf(states[0])).toBe(0)
    expect(roomAt(world, bought.guests[0].place)).toBe("hallway")
    expect(bought.guests[0].says?.line).toBe("buysSnack")
    // One a day
    expect(moneyOf(last)).toBe(sells)
  })

  it("drops the wrapper on the floor a little later, where they are by then", () => {
    const i = states.findIndex((state) => wrappersOn(state).length > 0)
    const dropped = states[i]
    expect(i).toBeGreaterThan(CONFIG.stepsPerSecond)
    const [id] = wrappersOn(dropped)
    const at = dropped.litter[id]
    if (at.kind !== "floor") throw new Error("It isn't on the floor")
    const { width, height, kind } = thingOf(world, id).thing
    const middle = middleOf({ ...at, width, height })
    const { place } = dropped.guests[0]
    expect(Math.abs(middle.x - place.x)).toBeLessThan(CONFIG.unitsPerTile)
    expect(Math.abs(middle.y - place.y)).toBeLessThan(CONFIG.unitsPerTile)
    expect(isRubbish(kind)).toBe(true)
    expect(["lobby", "hallway"]).toContain(roomAt(world, middle))
    expect(wrappersOn(last)).toHaveLength(1)
  })

  it("doesn't mind the one they have dropped themselves", () => {
    for (const { guests } of states)
      expect(guests[0]).not.toHaveProperty("sawLitter")
  })

  it("is saved with it at any time", () => {
    for (let i = 0; i < states.length; i += 50)
      expect(readSave(writeSave(states[i]))).toEqual({
        ...{ ok: true, state: states[i] },
      })
  })

  it("buys nothing where there is no machine, nor without an appetite", () => {
    const without = play(passing({}, { innOwns: [] })).at(-1)!
    expect(moneyOf(without)).toBe(0)
    expect(without).not.toHaveProperty("earned")
    const full = play(passing(), buying(0)).at(-1)!
    expect(moneyOf(full)).toBe(0)
    // Nor do they think about it again that day.
    expect(full.guests[0].snack).toEqual({ day: DAY })
    const back = passing({ snack: { day: DAY } })
    expect(moneyOf(play(back).at(-1)!)).toBe(0)
  })

  it("is hungry again on the next day", () => {
    const snack = { day: DAY - 1 }
    expect(moneyOf(play(passing({ snack })).at(-1)!)).toBe(sells)
  })

  it("leaves no more about than there are, and none in the street", () => {
    const place = world.rooms.hallway.markers["room-1-door"]
    const { x, y } = thingOf(world, WRAPPERS[0]).thing
    const litter = Object.fromEntries(
      WRAPPERS.map((id) => [id, { kind: "floor", x, y } as const]),
    )
    const start = passing()
    const full = { ...start, litter: { ...start.litter, ...litter } }
    expect(play(full).at(-1)!.litter).toEqual(full.litter)
    const goes = play(passing({ plan: "goOut", place })).at(-1)!
    for (const id of wrappersOn(goes)) {
      const at = goes.litter[id]
      const { thing } = thingOf(world, id)
      if (at.kind === "floor")
        expect(roomAt(world, middleOf({ ...thing, ...at }))).not.toBe("street")
    }
  })
})

it("is wanted by most guests, but not by all, and pays off in some days", () => {
  expect(percent).toBeGreaterThan(50)
  expect(percent).toBeLessThan(100)
  const aDay = (Object.keys(world.guestRooms).length * sells * percent) / 100
  expect(price / aDay).toBeGreaterThan(2)
  expect(price / aDay).toBeLessThan(5)
})

describe("what machines earn", () => {
  const state: GameState = {
    ...{ ...passing(), guests: [], keys: emptyInn(DAY, 0).keys },
    earned: { inAll: 30, day: DAY, onDay: 12 },
  }

  it("is in the report on its day, and in all that was taken", () => {
    const { taken, takenInAll } = dayReportOf(world, state, DAY, CONFIG)
    expect([taken, takenInAll]).toEqual([12, 30])
    expect(dayReportOf(world, state, DAY - 1, CONFIG).taken).toBe(0)
  })

  it("can be spent in the shop, and is gone then", () => {
    const { price } = CONFIG.shop.keyRing
    const shopping: GameState = {
      ...{ ...state, earned: { inAll: price, day: DAY, onDay: price } },
      players: [
        {
          ...{ id: "ann", place: world.desk },
          ...{ inBed: DAY, page: "shop", reads: 0 },
        },
      ],
    }
    const input = { ann: { ...NO_INPUT, choice: "keyRing" } }
    const bought = frozenTick(world, shopping, input)
    expect(bought.players[0].owns).toEqual(["keyRing"])
    expect(moneyOf(bought)).toBe(0)
    const poor = { ...shopping, earned: { ...shopping.earned!, inAll: 1 } }
    const { players } = frozenTick(
      ...([
        world,
        { ...poor, earned: { inAll: 1, day: DAY, onDay: 1 } },
      ] as const),
      input,
    )
    expect(players[0].owns).toBeUndefined()
  })

  it("is refused where it can't be", () => {
    const read = (earned: unknown) =>
      stateOf({ ...state, earned } as GameState, world)
    expect(read(state.earned)).not.toBeNull()
    for (const wrong of [
      { inAll: 3, day: DAY, onDay: 4 },
      { inAll: 3, day: DAY + 1, onDay: 3 },
      { inAll: -1, day: DAY, onDay: -1 },
      { inAll: 3 },
    ])
      expect(read(wrong)).toBeNull()
  })
})
