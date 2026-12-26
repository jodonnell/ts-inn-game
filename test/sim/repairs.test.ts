import { describe, expect, it } from "vitest"
import { bedIdOf } from "@/src/sim/betterBeds"
import { isNight } from "@/src/sim/bedtime"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { extrasIn } from "@/src/sim/extras"
import { CHEF, LYLE } from "@/src/sim/hiring"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { isFullyClean, wrongIn } from "@/src/sim/faults"
import { stockOf, type Stock } from "@/src/sim/junk"
import { litterIn } from "@/src/sim/litter"
import { isToMakeUp } from "@/src/sim/makingUp"
import { MENU } from "@/src/sim/menu"
import { eveningBill, moneyOf } from "@/src/sim/money"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { nextRepair, saleOf } from "@/src/sim/repairs"
import { askedOf, isPageChoice } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { innItemsIn, itemsIn } from "@/src/sim/shop"
import type { GameState, Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isOverlapping, middleOf, roomAt } from "@/src/sim/world"
import { DUG } from "./dug"
import { frozenTick } from "./frozen"
import { WING } from "./grownInn"
import { emptyInn, playUntil } from "./sallysDay"
import {
  DAY,
  drawnToday,
  HOUR,
  minutesOf,
  NO_TROUBLE,
  UP_ALL_NIGHT,
} from "./saturday"
import { PRESS } from "./states"

/*
 * Rooms that the storm has closed are repaired from the shop, one after the other: see
 * repairs.ts.
 */

const CLOSING = Object.keys(world.guestRooms).filter(
  (room) => world.guestRooms[room].closesOn !== undefined,
)
const [first, second] = CLOSING
/** The better beds of all rooms */
const BEDS = Object.keys(world.guestRooms).map(bedIdOf)
const DAY_CLOSED = world.guestRooms[first].closesOn!
/** All that the kitchen can learn to make, learnt by then */
const WHOLE_MENU = Object.fromEntries(MENU.map((id) => [id, DAY_CLOSED]))
const [cheap, dear] = CONFIG.repair.prices
const { price: shoes } = CONFIG.shop.runningShoes
const { markers } = world.rooms["manager-room"]
const repair = (room: string) => `repair:${room}`

/**
 * The evening after the storm, with everybody in the shop, this much money, and the cellar
 * empty. The inn has all else that the shop has for it.
 */
const shopping = (
  money: number,
  ids: readonly string[] = ["ann"],
  change: Partial<GameState> = {},
): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  const evening = emptyInn(DAY_CLOSED, 22 * HOUR)
  return {
    ...evening,
    closedRooms: CLOSING,
    innOwns: [...innItemsIn(CONFIG), ...BEDS],
    kitchen: { opensOn: DAY_CLOSED, menu: WHOLE_MENU },
    bar: { opensOn: DAY_CLOSED },
    junk: DUG,
    wings: { [WING]: { opensOn: DAY_CLOSED + 1 + CONFIG.wing.buildDays } },
    players: ids.map((id, i) => ({
      ...{ id, place: places[i], inBed: DAY_CLOSED, page: "shop", reads: 0 },
    })),
    payments: [
      {
        ...{ guest: "pat", room: "room-1", stars: 4 },
        ...{ amount: money, fullPrice: money },
        ...{ reasons: [], paidAt: 0 },
      },
    ],
    ...change,
  }
}
const step = (state: GameState, choices: Record<string, string> = {}) => {
  const inputs = Object.fromEntries(
    Object.entries(choices).map(([id, choice]) => [
      id,
      { ...NO_INPUT, choice },
    ]),
  )
  const next = frozenTick(world, state, inputs)
  expect(stateOf(next, world)).toBe(next)
  return next
}
const choicesOf = (state: GameState, id = "ann") =>
  askedOf(world, state, id)?.choices
/** Until this one can choose again. */
const rested = (start: GameState, id = "ann") => {
  let state = start
  while (choicesOf(state, id)?.length === 0) state = step(state)
  return state
}

/** What a player can buy for themselves with so much money, in the order it is shown. */
const ownFor = (money: number) =>
  itemsIn(CONFIG)
    .filter((id) => CONFIG.shop[id].price <= money)
    .toSorted((one, other) => CONFIG.shop[one].price - CONFIG.shop[other].price)
/** What Sally is paid more for, and Lyle and the chef, who all cost nothing at once. */
const STAFF = [...extrasIn(CONFIG), LYLE, CHEF]
/** And what the cellar gave is sold by this, while there is any that no repair needs. */
const SELL = "sellJunk"

describe("the repair of a room in the shop", () => {
  it("is on offer for one room at a time, the second at a higher price", () => {
    const start = shopping(cheap + dear)
    expect(choicesOf(start)).toEqual([
      ...["goodNight", ...ownFor(cheap + dear), SELL, ...STAFF, repair(first)],
    ])
    const one = step(start, { ann: repair(first) })
    expect(moneyOf(one)).toBe(dear)
    const next = rested(one)
    expect(choicesOf(next)).toContain(repair(second))
    expect(choicesOf(next)).not.toContain(repair(first))
    const both = rested(step(next, { ann: repair(second) }))
    expect(moneyOf(both)).toBe(0)
    expect(choicesOf(both)).toEqual(["goodNight", SELL, ...STAFF])
  })

  it("costs as much whichever room is first", () => {
    const start = shopping(cheap, ["ann"], { closedRooms: [second] })
    expect(choicesOf(start)).toContain(repair(second))
    expect(moneyOf(step(start, { ann: repair(second) }))).toBe(0)
  })

  it("isn't on offer while no room is closed, nor without the money", () => {
    const open = shopping(1000, ["ann"], { closedRooms: [] })
    expect(choicesOf(open)).toEqual([
      "goodNight",
      ...ownFor(1000),
      SELL,
      ...STAFF,
    ])
    const poor = shopping(cheap - 1)
    expect(choicesOf(poor)).toEqual([
      "goodNight",
      ...ownFor(cheap - 1),
      SELL,
      ...STAFF,
    ])
    expect(moneyOf(step(poor, { ann: repair(first) }))).toBe(cheap - 1)
  })

  it("is paid once if two buy it, at once or one after the other", () => {
    const start = shopping(cheap + dear, ["ann", "bob"])
    const atOnce = step(start, { ann: repair(first), bob: repair(first) })
    expect(moneyOf(atOnce)).toBe(dear)
    const late = step(step(start, { bob: repair(first) }), {
      ann: repair(first),
    })
    expect(moneyOf(late)).toBe(dear)
    // What each has is their own, and this is nobody's.
    expect(late.players.map(({ owns }) => owns)).toEqual([undefined, undefined])
  })

  it("holds back all in the shop for a moment, so that nobody buys the next by mistake", () => {
    const start = shopping(cheap + dear, ["ann", "bob"])
    const bought = step(start, { ann: repair(first) })
    for (const id of ["ann", "bob"]) {
      expect(choicesOf(bought, id)).toEqual([])
      expect(moneyOf(step(bought, { [id]: repair(second) }))).toBe(dear)
      expect(choicesOf(rested(bought, id), id)).toContain(repair(second))
    }
  })

  it("changes nothing for who has another page open, or none", () => {
    const start = shopping(cheap, ["ann", "bob"])
    const [ann, bob] = start.players
    for (const page of ["mortgage", undefined] as const) {
      const { page: _, ...onReport } = bob
      void _
      const reader: Player = page ? { ...onReport, page } : onReport
      const { players } = step(
        { ...start, players: [ann, reader] },
        { ann: repair(first) },
      )
      expect(players[1]).toEqual(reader)
    }
  })

  it("doesn't take the shoes from who buys those in the same step", () => {
    const start = shopping(cheap + shoes, ["ann", "bob"])
    const next = step(start, { ann: repair(first), bob: "runningShoes" })
    expect(moneyOf(next)).toBe(0)
    expect(next.players[1].owns).toEqual(["runningShoes"])
  })

  it("lets them go to sleep afterwards", () => {
    const bought = rested(step(shopping(cheap), { ann: repair(first) }))
    expect(isNight(step(bought, { ann: "goodNight" }))).toBe(true)
  })
})

describe("the wood and metal that a repair costs besides", () => {
  const [needs, more] = CONFIG.cellar.repairs
  const LOTS = 1000
  /** The same evening, with only so much left of what there was. */
  const withStock = (left: Stock, ids?: readonly string[]) => {
    const start = shopping(LOTS, ids)
    const { wood, metal } = stockOf(world, start, CONFIG)
    const spent = { wood: wood - left.wood, metal: metal - left.metal, paid: 0 }
    return { ...start, junkSpent: spent }
  }

  it("is taken from what the junk gave, for each of the two its own", () => {
    const start = shopping(LOTS)
    const { wood, metal } = stockOf(world, start, CONFIG)
    const one = step(start, { ann: repair(first) })
    expect(stockOf(world, one, CONFIG)).toEqual({
      wood: wood - needs.wood,
      metal: metal - needs.metal,
    })
    const both = step(rested(one), { ann: repair(second) })
    expect(stockOf(world, both, CONFIG)).toEqual({
      wood: wood - needs.wood - more.wood,
      metal: metal - needs.metal - more.metal,
    })
    // Money goes as before.
    expect(moneyOf(both)).toBe(LOTS - cheap - dear)
  })

  it("has to be there, all of both", () => {
    expect(choicesOf(withStock(needs))).toContain(repair(first))
    for (const left of [
      { ...needs, wood: needs.wood - 1 },
      { ...needs, metal: needs.metal - 1 },
      { wood: 0, metal: 0 },
    ]) {
      const start = withStock(left)
      expect(choicesOf(start)).not.toContain(repair(first))
      const same = step(start, { ann: repair(first) })
      expect(moneyOf(same)).toBe(LOTS)
      expect(stockOf(world, same, CONFIG)).toEqual(left)
    }
  })

  it("is paid once by two who buy it at once, or one after the other", () => {
    const start = withStock(needs, ["ann", "bob"])
    const gone = { wood: 0, metal: 0 }
    const atOnce = step(start, { ann: repair(first), bob: repair(first) })
    expect(stockOf(world, atOnce, CONFIG)).toEqual(gone)
    const late = step(step(start, { bob: repair(first) }), {
      ann: repair(first),
    })
    expect(stockOf(world, late, CONFIG)).toEqual(gone)
    expect(late.reopensOn).toEqual(atOnce.reopensOn)
    expect(moneyOf(late)).toBe(LOTS - cheap)
  })

  it("can be dug up for both, with some left over", () => {
    const { wood, metal } = stockOf(world, shopping(0), CONFIG)
    expect(wood).toBeGreaterThan(needs.wood + more.wood)
    expect(metal).toBeGreaterThan(needs.metal + more.metal)
  })
})

describe("selling what the cellar gave", () => {
  const { repairs, sells } = CONFIG.cellar
  const all = stockOf(world, shopping(0), CONFIG)
  const needed = repairs.reduce((sum, { wood, metal }) => ({
    wood: sum.wood + wood,
    metal: sum.metal + metal,
  }))
  /** What is paid for so much. */
  const worth = ({ wood, metal }: Stock) =>
    Math.floor(wood / sells.woodFor1) + metal * sells.metalPays

  /** The evening with so much left, and these repairs paid. */
  const withLeft = (
    { wood, metal }: Stock,
    paid: readonly string[] = [],
    ids?: readonly string[],
  ) => ({
    ...shopping(0, ids),
    reopensOn: Object.fromEntries(paid.map((room) => [room, DAY_CLOSED + 1])),
    junkSpent: { wood: all.wood - wood, metal: all.metal - metal, paid: 0 },
  })

  it("pays for all that no repair needs, at one press, and leaves the rest", () => {
    const start = shopping(0)
    const spare = {
      wood: all.wood - needed.wood,
      metal: all.metal - needed.metal,
    }
    expect(choicesOf(start)).toContain(SELL)
    const sold = step(start, { ann: SELL })
    expect(moneyOf(sold)).toBe(worth(spare))
    expect(stockOf(world, sold, CONFIG)).toEqual(needed)
    expect(choicesOf(rested(sold))).not.toContain(SELL)
  })

  it("keeps what each repair takes that isn't paid yet, and nothing for those that are", () => {
    const [, more] = repairs
    const one = step(withLeft(needed, [first]), { ann: SELL })
    expect(stockOf(world, one, CONFIG)).toEqual(more)
    const none = step(withLeft(needed, CLOSING), { ann: SELL })
    expect(stockOf(world, none, CONFIG)).toEqual({ wood: 0, metal: 0 })
    expect(moneyOf(none)).toBe(worth(needed))
  })

  it("takes nothing of what there is too little of, and still buys the other", () => {
    const left = { wood: needed.wood - 1, metal: needed.metal + 3 }
    const sold = step(withLeft(left), { ann: SELL })
    expect(stockOf(world, sold, CONFIG)).toEqual({
      ...left,
      metal: needed.metal,
    })
    expect(moneyOf(sold)).toBe(worth({ wood: 0, metal: 3 }))
    expect(choicesOf(withLeft({ wood: 0, metal: 0 }))).not.toContain(SELL)
    expect(choicesOf(withLeft(needed))).not.toContain(SELL)
  })

  it("pays in whole dollars, and leaves the wood that is too little for one", () => {
    const odd = { wood: sells.woodFor1 + 1, metal: 0 }
    const sold = step(withLeft(odd, CLOSING), { ann: SELL })
    expect(moneyOf(sold)).toBe(1)
    expect(stockOf(world, sold, CONFIG)).toEqual({ wood: 1, metal: 0 })
    expect(choicesOf(rested(sold))).not.toContain(SELL)
  })

  it("can be done by a friend, whose choices come over the network", () => {
    expect(isPageChoice(world, SELL)).toBe(true)
  })

  it("pays once if two sell it at once, and holds both back", () => {
    const start = withLeft(needed, CLOSING, ["ann", "bob"])
    const sold = step(start, { ann: SELL, bob: SELL })
    expect(moneyOf(sold)).toBe(worth(needed))
    for (const id of ["ann", "bob"]) expect(choicesOf(sold, id)).toEqual([])
  })

  it("keeps what the storm is still to need, before it has closed any room", () => {
    const start = { ...shopping(0), closedRooms: [], stormHit: {} }
    const [kept] = [step(start, { ann: SELL })]
    expect(stockOf(world, kept, CONFIG)).toEqual(needed)
  })

  it("is poor pay: less than a night in the cheapest room for the whole cellar", () => {
    expect(worth(all)).toBeLessThan(
      Math.min(...Object.values(CONFIG.roomPrices)),
    )
  })
})

describe("selling it for a bill that can't be paid", () => {
  const { due } = eveningBill(shopping(0), DAY_CLOSED, CONFIG)
  const PAY = "payMortgage"
  /** The same evening with the bill open. */
  const billed = (money: number, ids: readonly string[] = ["ann"]) => {
    const evening = shopping(money, ids)
    const players = evening.players.map((each) => ({
      ...{ ...each, page: "mortgage" as const },
    }))
    return { ...evening, players }
  }
  const worth = saleOf(world, billed(0), CONFIG).pays
  const owes = (state: GameState) => eveningBill(state, DAY_CLOSED, CONFIG).due

  it("is on offer on the page of the bill, unless there is enough or nothing to sell", () => {
    expect(worth).toBeGreaterThan(0)
    expect(choicesOf(billed(due - 1))).toEqual([PAY, SELL])
    expect(choicesOf(billed(due))).toEqual([PAY])
    expect(choicesOf({ ...billed(0), junk: {} })).toEqual([PAY])
  })

  it("makes the bill less by all that it brings, whatever money there is", () => {
    for (const money of [0, CONFIG.mortgage.leaves, due - worth - 1]) {
      const sold = step(billed(money), { ann: SELL })
      expect(owes(sold)).toBe(due - worth)
      expect(moneyOf(sold)).toBe(money)
      expect(sold.players[0].page).toBe("mortgage")
      expect(choicesOf(rested(sold))).toEqual([PAY])
      const paid = step(rested(sold), { ann: PAY })
      // After Sally
      const rest = Math.max(0, money - CONFIG.maid.wage)
      expect(moneyOf(paid)).toBe(Math.min(rest, CONFIG.mortgage.leaves))
    }
  })

  it("pays all of it if that is enough, and leaves what is over", () => {
    const sold = step(billed(due - 1), { ann: SELL })
    const paid = step(rested(sold), { ann: PAY })
    expect(owes(paid)).toBe(0)
    expect(paid.paidUp).toBe(DAY_CLOSED)
    expect(moneyOf(paid)).toBe(worth - 1)
  })

  it("is done once by two, and the other sees it at once, but can't press by mistake", () => {
    const open = billed(0, ["ann", "bob"])
    const both = step(open, { ann: SELL, bob: SELL })
    const one = step(open, { ann: SELL })
    for (const sold of [both, one]) {
      expect(owes(sold)).toBe(due - worth)
      for (const id of ["ann", "bob"]) expect(choicesOf(sold, id)).toEqual([])
    }
  })

  it("helps also once the other has paid what there was", () => {
    const open = billed(CONFIG.mortgage.leaves, ["ann", "bob"])
    const paid = step(open, { ann: PAY })
    const sold = step(paid, { bob: SELL })
    expect(owes(sold)).toBe(owes(paid) - worth)
    expect(moneyOf(sold)).toBe(moneyOf(paid))
  })
})

/** The last step of the day on which the storm got in, once both rooms are paid for. */
const lastStep = (
  rooms: readonly string[] = CLOSING,
  change: Partial<GameState> = {},
): GameState => {
  const midnight = emptyInn(DAY_CLOSED + 1, CONFIG.newDay)
  const { stormHit } = midnight
  return {
    ...{ ...midnight, step: midnight.step - 1, stormHit },
    ...{ closedRooms: CLOSING, random: 1 },
    reopensOn: Object.fromEntries(rooms.map((room) => [room, DAY_CLOSED + 1])),
    ...change,
  }
}

describe("a room whose repair is paid", () => {
  it("is open as the next day begins, and not before, and never closes again", () => {
    const evening = step(shopping(cheap), { ann: repair(first) })
    expect(evening.closedRooms).toEqual(CLOSING)
    const start = lastStep([first])
    const before = step({ ...start, step: start.step - 1 })
    expect(before.closedRooms).toEqual(CLOSING)
    const opened = step(before)
    expect(opened.closedRooms).toEqual([second])
    expect(step(opened).closedRooms).toEqual([second])
    // Nor is it for sale again.
    const noon = emptyInn(DAY_CLOSED + 1, 12 * HOUR)
    const { closedRooms, reopensOn } = opened
    const later = step({ ...noon, closedRooms, reopensOn })
    expect(later.closedRooms).toEqual([second])
    expect(nextRepair(world, { closedRooms: [], reopensOn }, CONFIG)).toBeNull()
  })

  it("is open whoever is still up, in whichever room, and leaves them as they are", () => {
    const places = [
      world.guestRooms[first].hallwayEntrance,
      world.rooms.lobby.markers["manager-room-door"],
    ]
    const players = places.map((place, i): Player => ({ id: `p${i}`, place }))
    const state = step(lastStep(CLOSING, { players, ...UP_ALL_NIGHT }))
    expect(state.closedRooms).toEqual([])
    expect(state.players).toEqual(players)
  })

  it.each([1, 2, 3])(
    "has guests come for it on that day, seed %i",
    (random) => {
      const comesTo = (rooms: readonly string[]) => {
        const arrivals = { day: DAY_CLOSED, came: 0, due: [] }
        const start = lastStep(rooms, { arrivals, random })
        const { day, due } = step(start).arrivals
        expect(day).toBe(DAY_CLOSED + 1)
        return due.length
      }
      const { from, to } = CONFIG.arrivals.later.extra
      const open = Object.keys(world.guestRooms).length
      // One comes for each room, and at times one more.
      const more = comesTo(CLOSING) - open
      expect(more).toBeGreaterThanOrEqual(from)
      expect(more).toBeLessThan(to)
    },
  )
})

describe("a repair bought once the next day has begun, on the evening's page", () => {
  /** Bob, who shops too or is still up, is in another room than Ann in the lobby. */
  const late = (money: number, bob: Partial<Player> = {}) => {
    const { players, ...evening } = shopping(money, ["ann", "bob"])
    const { step } = emptyInn(DAY_CLOSED + 1, CONFIG.newDay)
    const change = players.map((each) =>
      each.id === "bob" ? { ...each, ...bob } : each,
    )
    return { ...evening, step, players: change }
  }

  it("has the room open at once, for the same morning", () => {
    const state = step(late(cheap), { ann: repair(first) })
    expect(moneyOf(state)).toBe(0)
    expect(state.closedRooms).toEqual([second])
    expect(isToMakeUp(world, state, first)).toBe(true)
  })

  it("leaves who is still up as they are", () => {
    const start = late(cheap)
    const place = world.guestRooms[first].hallwayEntrance
    const [ann] = start.players
    const up: Player = { id: "bob", place }
    const state = step({ ...start, players: [ann, up] }, { ann: repair(first) })
    expect(state.closedRooms).toEqual([second])
    expect(state.players[1]).toEqual(up)
  })

  it("is paid once by two, on both sides of that moment or after it", () => {
    const both = { ann: repair(first), bob: repair(first) }
    const start = late(cheap + dear)
    expect(moneyOf(step(start, both))).toBe(dear)
    const { step: begins } = start
    for (const before of [1, 2]) {
      const bought = step(
        { ...start, step: begins - before },
        { ann: repair(first) },
      )
      let state = step(bought, { bob: repair(first) })
      state = step(rested(state, "bob"), { bob: repair(first) })
      expect(moneyOf(state)).toBe(dear)
      expect(state.closedRooms).toEqual([second])
      const next = step(state, { bob: repair(second) })
      expect(moneyOf(next)).toBe(0)
      expect(next.closedRooms).toEqual([])
    }
  })
})

describe("a room as it is open again", () => {
  const { strewn, mud: patches } = CONFIG.repair
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]
  const opened = (random: number, change: Partial<GameState> = {}) =>
    step(lastStep(CLOSING, { random, ...change }))
  const bedIn = (room: string) => world.rooms[room].fixtures[0].id
  const towelsIn = (room: string) =>
    world.rooms[room].litter.find(({ kind }) => kind === "towels")!.id
  const mudIn = ({ mud }: GameState, room: string) =>
    mud.filter((patch) => roomAt(world, middleOf(patch)) === room)

  it("is filthy, and has to be made up", () => {
    for (const random of SEEDS) {
      const state = opened(random)
      for (const room of CLOSING) {
        expect(isToMakeUp(world, state, room)).toBe(true)
        expect(wrongIn(world, state, room)).toBe("both")
        expect(state.fixtures[bedIn(room)].linen).toBe("used")
        expect(state.litter[towelsIn(room)].kind).toBe("used")
        const lying = litterIn(world, state, room, CONFIG)
        expect(lying.length).toBeGreaterThanOrEqual(strewn.from)
        expect(lying.length).toBeLessThan(strewn.to)
      }
    }
  })

  it("has mud on its floor, that lies on or under nothing", () => {
    for (const random of SEEDS) {
      const state = opened(random)
      for (const room of CLOSING) {
        const mud = mudIn(state, room)
        expect(mud.length).toBeGreaterThanOrEqual(patches.from)
        expect(mud.length).toBeLessThan(patches.to)
        const { walls, furniture, fixtures } = world.rooms[room]
        const others = litterIn(world, state, room, CONFIG)
        for (const patch of mud) {
          const things = [...walls, ...furniture, ...fixtures, ...others]
          const more = mud.filter((each) => each !== patch)
          for (const thing of [...things, ...more])
            expect(isOverlapping(patch, thing)).toBe(false)
        }
      }
    }
  })

  it("is another mess in another game, and the same in the same", () => {
    const [one, again, other] = [1, 1, 2].map((random) => opened(random))
    expect(again).toEqual(one)
    expect(other.litter).not.toEqual(one.litter)
    expect(other.mud).not.toEqual(one.mud)
  })

  it("keeps all that was there or elsewhere, and all sheets and towels", () => {
    const stripped = bedIn(first)
    const start = lastStep()
    const patch = { id: "mud-1-gus", ...CONFIG.mudPatch, work: 0 }
    const lobby = { ...patch, ...world.desk }
    const before: GameState = {
      ...{ ...start, mud: [lobby] },
      fixtures: {
        ...start.fixtures,
        [stripped]: { done: false, work: 0, linen: "none" },
      },
      litter: { ...start.litter, [towelsIn(first)]: { kind: "inWash" } },
      // What was taken off them is on the shelves by now.
      laundry: {
        ...start.laundry,
        sheets: start.laundry.sheets + 1,
        towels: start.laundry.towels + 1,
      },
    }
    const state = step(before)
    expect(state.fixtures[stripped].linen).toBe("none")
    expect(state.litter[towelsIn(first)].kind).toBe("inWash")
    expect(state.laundry).toEqual(before.laundry)
    expect(state.mud).toContainEqual(lobby)
    for (const [room, { litter }] of Object.entries(world.rooms))
      for (const { id } of CLOSING.includes(room) ? [] : litter)
        expect(state.litter[id]).toEqual(before.litter[id])
  })
})

describe("from the shop to the next guest", () => {
  it.each([[["ann"]], [["ann", "bob"]]])(
    "has both rooms open and filthy as they get up: %o",
    (ids) => {
      let state = shopping(cheap + dear, ids)
      for (const room of CLOSING)
        state = rested(step(state, { ann: repair(room) }))
      state = step(
        state,
        Object.fromEntries(ids.map((id) => [id, "goodNight"])),
      )
      expect(isNight(state)).toBe(true)
      while (isNight(state)) state = step(state)
      expect(state.players.some(({ inBed }) => inBed !== undefined)).toBe(false)
      expect(roomsToGiveIn(world, state)).toEqual(Object.keys(world.guestRooms))
      for (const room of CLOSING)
        expect(isToMakeUp(world, state, room)).toBe(true)
    },
  )

  it("has Sally make them up and mop them, with all linen still there", () => {
    const start = { ...step(lastStep()), ...NO_TROUBLE }
    // She is slow: it is one of them a day, and then the mud.
    const days = CLOSING.length + 1
    const last = drawnToday(
      playUntil(start, minutesOf(start) + days * DAY).at(-1)!,
    )
    expect(stateOf(last, world)).toBe(last)
    expect(last.closedRooms).toEqual([])
    for (const room of CLOSING)
      expect(isFullyClean(world, last, room)).toBe(true)
    expect(last.mud).toEqual([])
    const { washer, dryer, ...shelves } = last.laundry
    for (const what of ["sheets", "towels"] as const) {
      const there = [shelves, washer, dryer].map((all) => all?.[what] ?? 0)
      const sum = there.reduce((one, other) => one + other, 0)
      expect(sum).toBe(CONFIG.linen.spares)
    }
  })
})

it("is closed by the storm, repaired from the shop, and open for good, all in play", () => {
  const evening = shopping(1000)
  const { payments, junk } = evening
  const place = markers["by-bed"]
  const start: GameState = {
    ...{ ...emptyInn(DAY_CLOSED, 9 * HOUR), stormHit: {}, payments, junk },
    players: [{ id: "ann", place }],
  }
  /** She goes to bed in the evening, buys one repair, and closes all pages. */
  const plays = (state: GameState): PlayerInput => {
    const [{ inBed }] = state.players
    const choices = choicesOf(state) ?? []
    const choice = choices.find((id) => id === repair(first)) ?? choices[0]
    if (choice) return { ...NO_INPUT, choice }
    const isEvening =
      minutesOf(state) >= DAY_CLOSED * DAY + CONFIG.bedtime.from &&
      minutesOf(state) < (DAY_CLOSED + 1) * DAY
    return isEvening && inBed === undefined ? PRESS : NO_INPUT
  }
  const states = [start]
  while (minutesOf(states.at(-1)!) < (DAY_CLOSED + 3) * DAY) {
    const state = states.at(-1)!
    const next = tick(world, state, { ann: plays(state) })
    if (stateOf(next, world) !== next)
      throw new Error(`Refused at ${minutesOf(next)}`)
    states.push(next)
  }
  const closes = states.findIndex((each) => each.closedRooms.length > 0)
  expect(states[closes].closedRooms).toEqual(CLOSING)
  const opens = states.findIndex(
    (each, i) => i > closes && !each.closedRooms.includes(first),
  )
  expect(states[opens - 1].reopensOn).toEqual({ [first]: DAY_CLOSED + 1 })
  for (const { closedRooms, stormHit } of states.slice(opens)) {
    expect(closedRooms).toEqual([second])
    expect(stormHit).toEqual(states[closes].stormHit)
  }
  const spent = states.at(-1)!.spent.shop
  expect(spent).toBe(cheap)
})
