import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { dumpBag } from "@/src/sim/garbage"
import { taskOf } from "@/src/sim/housework"
import { interactionsOf } from "@/src/sim/interaction"
import { weekdayOf } from "@/src/sim/clock"
import { createGame } from "@/src/sim/createGame"
import { stepTroubles } from "@/src/sim/troubles"
import { bagIdOf, bigBagIdOf } from "@/src/sim/litter"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { whereItGoes } from "@/src/sim/whereTo"
import type { Place, Rect } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"
import { PRESS } from "./states"

const { garbage: rules, canHolds } = CONFIG
const roomWith = (kind: "dumpster" | "can") =>
  Object.keys(world.rooms).find((room) => world.rooms[room][kind])!
const STREET = roomWith("dumpster")
const CLOSET = roomWith("can")
const below = ({ x, y, width, height }: Rect): Place => ({
  x: x + width / 2,
  y: y + height + CONFIG.playerHalfSize + 1,
})
const AT_BIG_BIN = below(world.rooms[STREET].dumpster!)

/** An inn without guests, at so many minutes, with ann beside the big bin. */
const inn = (
  minutes: number,
  changes: Partial<GameState> = {},
  place = AT_BIG_BIN,
): GameState => {
  const night = at(fridayNight(world), minutes)
  const [ann] = night.players
  return {
    ...{ ...night, guests: [], players: [{ ...ann, place }] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    ...changes,
  }
}
const carried = { kind: "carried", by: "ann" } as const
const BAG = bagIdOf(Object.keys(world.guestRooms)[0], 1)
const BIG = bigBagIdOf(CLOSET, 1)
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], CONFIG).tap
const press = (state: GameState) => frozenTick(world, state, { ann: PRESS })

const LATER = rules.fromDay * DAY + 12 * HOUR

describe("the big bin", () => {
  const withBags = (level: number, bags: GameState["bags"]) =>
    inn(LATER, { dumpsters: { [STREET]: level }, bags })

  it("fills up with each bag from the later days on, and not before", () => {
    const bags = { [BAG]: carried }
    const later = press(inn(LATER, { bags }))
    expect(later.bags).toEqual({})
    expect(later.dumpsters).toEqual({ [STREET]: 1 })
    expect(stateOf(later, world)).toBe(later)
    const before = press(inn(LATER - DAY, { bags }))
    expect(before.bags).toEqual({})
    expect(before.dumpsters).toEqual({ [STREET]: 0 })
  })

  it("takes as many from the big bag as were in the can", () => {
    const place = below(world.rooms[CLOSET].can!)
    const cans = { [CLOSET]: 5 }
    const taken = press(inn(LATER, { cans }, place))
    const [bag] = Object.keys(taken.bags)
    expect(taken.bags[bag]).toEqual({ ...carried, count: 5 })
    const put = press(taken)
    expect(put.bags[bag]).toMatchObject({ kind: "floor", count: 5 })
    const full = press(withBags(2, { [BIG]: { ...carried, count: 5 } }))
    expect(full.bags).toEqual({})
    expect(full.dumpsters).toEqual({ [STREET]: 7 })
  })

  it("leaves in hand what doesn't fit, and takes nothing once it is full", () => {
    const start = withBags(rules.binHolds - 2, {
      [BIG]: { ...carried, count: canHolds },
    })
    const next = press(start)
    expect(next.dumpsters).toEqual({ [STREET]: rules.binHolds })
    expect(next.bags).toEqual({ [BIG]: { ...carried, count: canHolds - 2 } })
    expect(stateOf(next, world)).toBe(next)
    expect(tapOf(next)).toEqual({ kind: "bigBinFull", room: STREET })
    expect(whereItGoes(world, next, next.players[0], CONFIG).goals).toEqual([])
    const again = press(next)
    expect(again.bags).toEqual(next.bags)
    expect(again.dumpsters).toEqual(next.dumpsters)
  })

  it.each([true, false])(
    "takes a bag only from who carries it: filling up %s",
    (fillsUp) => {
      const bins = { bags: { [BAG]: carried }, dumpsters: { [STREET]: 0 } }
      const dump = (id: string, by: string) =>
        dumpBag(bins, id, STREET, by, fillsUp, CONFIG)
      expect(dump(BAG, "bob")).toEqual(bins)
      expect(dump(BIG, "ann")).toEqual(bins)
      expect(dump(BAG, "ann").bags).toEqual({})
    },
  )

  it("must hold no more than it can, and be of this inn", () => {
    for (const dumpsters of [
      { [STREET]: rules.binHolds + 1 },
      { [STREET]: -1 },
      { [CLOSET]: 1 },
      {},
    ])
      expect(stateOf(inn(LATER, { dumpsters }), world)).toBeNull()
    for (const count of [0, canHolds + 1, "2"]) {
      const bags = { [BIG]: { ...carried, count } } as GameState["bags"]
      expect(stateOf(inn(LATER, { bags }), world)).toBeNull()
    }
    const small = { [BAG]: { ...carried, count: 2 } }
    expect(stateOf(inn(LATER, { bags: small }), world)).toBeNull()
  })

  it("has Sally leave a bin alone while there is no room for its bag", () => {
    const [room] = Object.keys(world.guestRooms)
    const night = inn(LATER)
    const with1 = {
      ...{ ...night, bins: { ...night.bins, [room]: 1 } },
      ...{ cans: { [CLOSET]: canHolds } },
    }
    const nextFor = (level: number) =>
      taskOf(
        world,
        { ...with1, dumpsters: { [STREET]: level } },
        ...([room, CONFIG] as const),
      )
    expect(nextFor(0)).toMatchObject({ id: `bin-${room}` })
    expect(nextFor(rules.binHolds)).toBeUndefined()
  })
})

describe("the garbage truck", () => {
  const start = createGame(world, { seed: 3, players: ["ann"] })
  /** What is drawn for each of so many days, from the first on. */
  const drawn = Array.from({ length: 15 }, (_, day) => {
    const morning = at(start, day * DAY + CONFIG.newDay + 1)
    return stepTroubles(world, morning, CONFIG).troubles
  })

  it("comes on set days of the week, at the same time, and never on the first days", () => {
    const comes = drawn.filter(({ truckAt }) => truckAt !== undefined)
    expect(comes.length).toBeGreaterThan(2)
    for (const { day, truckAt } of comes) {
      expect(rules.comesOn).toContain(weekdayOf(day))
      expect(truckAt).toBe(day * DAY + rules.comesAt)
    }
    const days = comes.map(({ day }) => day)
    expect(Math.min(...days)).toBeGreaterThan(rules.fromDay)
    // Soon enough for most who play on past the first days to meet it
    expect(Math.min(...days)).toBeLessThanOrEqual(rules.fromDay + 2)
    expect(rules.comesAt).toBeGreaterThan(CONFIG.bedtime.wakeAt + HOUR)
  })

  const day = drawn.find(({ truckAt }) => truckAt !== undefined)!.day
  const truckAt = day * DAY + rules.comesAt
  const before = (changes: Partial<GameState> = {}) => {
    const troubles = { random: 1, day, truckAt }
    const dumpsters = { [STREET]: rules.binHolds }
    return inn(truckAt - 1, { troubles, dumpsters, ...changes })
  }
  /** Every state for a few minutes. */
  const played = (from: GameState) => {
    const states = [from]
    while (minutesOf(states.at(-1)!) < truckAt + 2)
      states.push(frozenTick(world, states.at(-1)!))
    return states
  }

  it("empties the big bin as it comes, once, and nothing else", () => {
    const left = {
      bags: { [BAG]: { kind: "floor", ...AT_BIG_BIN } as const },
      cans: { [CLOSET]: 3 },
    }
    const states = played(before(left))
    const emptied = states.find(({ dumpsters }) => dumpsters[STREET] === 0)!
    expect(minutesOf(emptied)).toBeGreaterThanOrEqual(truckAt)
    expect(minutesOf(states[states.indexOf(emptied) - 1])).toBeLessThan(truckAt)
    expect(emptied.bags).toEqual(left.bags)
    expect(emptied.cans).toEqual(left.cans)
    const later = { ...emptied, dumpsters: { [STREET]: 1 } }
    expect(played(later).at(-1)!.dumpsters).toEqual({ [STREET]: 1 })
  })

  it("has who comes too late with a bag call after it, and nobody else", () => {
    const [ann] = before().players
    const bob = { ...ann, id: "bob" }
    const saidWith = (bags: GameState["bags"]) => {
      const states = played(before({ players: [ann, bob], bags }))
      const emptied = states.findIndex(({ dumpsters }) => !dumpsters[STREET])
      expect(states[emptied - 1].players.some(({ said }) => said)).toBe(false)
      expect(stateOf(states[emptied], world)).toBe(states[emptied])
      return states[emptied].players.map(({ said }) => said?.choice)
    }
    const byBob = { kind: "carried", by: "bob" } as const
    expect(saidWith({ [BAG]: byBob })).toEqual([undefined, "waitOneMore"])
    expect(saidWith({ [BIG]: byBob })).toEqual([undefined, "waitOneMore"])
    expect(saidWith({})).toEqual([undefined, undefined])
  })

  it("doesn't come on another day", () => {
    const none = before({ troubles: { random: 1, day } })
    expect(played(none).at(-1)!.dumpsters).toEqual(none.dumpsters)
  })

  it("must be to come on the day it is drawn for", () => {
    const state = before()
    expect(stateOf(state, world)).toBe(state)
    const troubles = { ...state.troubles, truckAt: truckAt + DAY }
    expect(stateOf({ ...state, troubles }, world)).toBeNull()
  })
})
