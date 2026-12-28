import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { bedIdOf, nextBed, priceOfNight } from "@/src/sim/betterBeds"
import { billOf } from "@/src/sim/checkingOut"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf } from "@/src/sim/money"
import { askedOf, isPageChoice } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { innItemsIn } from "@/src/sim/shop"
import { type GameState, type Guest } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { startTalk } from "@/src/sim/talking"
import { frozenTick } from "./frozen"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"
import { busyMorning } from "./busyMorning"

/*
 * Better beds, which the shop sells room by room: see betterBeds.ts.
 */

const { price, perNight } = CONFIG.betterBed
const ROOMS = Object.keys(world.guestRooms)
const [first, second, third] = ROOMS
const EVENING = 1

const step = (state: GameState, choice: string | null = null) => {
  const next = frozenTick(world, state, { ann: { ...NO_INPUT, choice } })
  expect(stateOf(next, world)).toBe(next)
  return next
}

describe("a better bed in the shop", () => {
  const shopping = (
    money: number,
    change: Partial<GameState> = {},
  ): GameState => ({
    ...emptyInn(EVENING, 22 * HOUR),
    ...{
      innOwns: innItemsIn(CONFIG),
      kitchen: { opensOn: 0 },
      bar: { opensOn: 0 },
    },
    players: [
      {
        ...{ id: "ann", place: world.rooms["manager-room"].markers["by-bed"] },
        ...{ inBed: EVENING, page: "shop", reads: 0 },
      },
    ],
    payments: [
      {
        ...{ guest: "pat", room: first, stars: 4 },
        ...{ amount: money, fullPrice: money, reasons: [], paidAt: 0 },
      },
    ],
    ...change,
  })
  const bedsIn = (state: GameState) =>
    askedOf(world, state, "ann")!.choices.filter((id) => id.startsWith("bed:"))
  const rested = (start: GameState) => {
    let state = start
    while (askedOf(world, state, "ann")?.choices.length === 0)
      state = step(state)
    return state
  }

  it("is on offer for one room after another, until all have one", () => {
    let state = shopping(ROOMS.length * price)
    for (const room of ROOMS) {
      expect(bedsIn(state)).toEqual([bedIdOf(room)])
      const before = moneyOf(state)
      state = step(state, bedIdOf(room))
      expect(moneyOf(state)).toBe(before - price)
      expect(state.innOwns).toContain(bedIdOf(room))
      state = rested(state)
    }
    expect(bedsIn(state)).toEqual([])
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  })

  it("isn't for a room that is boarded up", () => {
    const closed = shopping(price, { closedRooms: [first] })
    expect(bedsIn(closed)).toEqual([bedIdOf(second)])
  })

  it("isn't for a room that somebody lives in for good", () => {
    const lived = shopping(price, { livedIn: { [first]: "armorer" } })
    expect(nextBed(world, lived)).toBe(bedIdOf(second))
  })

  it("isn't sold without the money", () => {
    expect(bedsIn(shopping(price - 1))).toEqual([])
  })

  it("is only for a guest room", () => {
    for (const room of ROOMS)
      expect(isPageChoice(world, bedIdOf(room))).toBe(true)
    expect(isPageChoice(world, bedIdOf("lobby"))).toBe(false)
    const read = (innOwns: readonly string[]) =>
      stateOf(
        { ...shopping(0), innOwns, kitchen: null, bar: undefined } as GameState,
        world,
      )
    expect(read([bedIdOf(first)])).not.toBeNull()
    expect(read([bedIdOf("lobby")])).toBeNull()
  })
})

describe("a guest in a better bed", () => {
  const [newcomer] = busyMorning(world, { seed: 1, players: [] }).guests.filter(
    ({ wasHere }) => !wasHere,
  )
  const nights = newcomer.checksOut - newcomer.cameOn
  const ANN = { kind: "player", id: "ann" } as const
  /** Once Ann has given them the key of a room, in an inn with one better bed. */
  const given = (room: string, from: Partial<Guest> = {}): Guest => {
    const morning = emptyInn(1, 12 * HOUR)
    const waits: Guest = {
      ...{ ...newcomer, plan: "wait", place: world.desk },
      ...from,
    }
    const start: GameState = {
      ...{ ...morning, innOwns: [bedIdOf(second)], guests: [waits] },
      keys: { ...morning.keys, [room]: ANN },
      players: [{ id: "ann", place: world.desk }],
    }
    const { guests } = startTalk(start, "ann", waits.id, start.step, CONFIG)
    expect(guests[0].room).toBe(room)
    return guests[0]
  }

  it("pays more for each night, and nobody else does", () => {
    const extra = nights * perNight
    expect(perNight).toBeGreaterThan(0)
    expect(billOf(given(second))).toBe(
      nights * CONFIG.roomPrices[second] + extra,
    )
    expect(billOf(given(third))).toBe(nights * CONFIG.roomPrices[third])
    const inn = { innOwns: [bedIdOf(second)] }
    expect(priceOfNight(inn, second, CONFIG)).toBe(
      CONFIG.roomPrices[second] + perNight,
    )
    expect(priceOfNight(inn, third, CONFIG)).toBe(CONFIG.roomPrices[third])
  })

  it("minds more: once anything bothers them, it costs another star", () => {
    const [fine, usual] = [given(second), given(third)]
    const { expectedMore, ignored } = CONFIG.stars
    expect(expectedMore).toBeLessThan(0)
    expect(happinessOf(fine)).toBe(happinessOf(usual))
    const bothered = { ignored: true } as const
    const cost = happinessOf({ ...usual, ...bothered }) - happinessOf(usual)
    expect(cost).toBe(ignored)
    expect(happinessOf({ ...fine, ...bothered })).toBe(
      happinessOf(fine) + ignored + expectedMore,
    )
    // Once, however much it is
    const twice = { ...bothered, lateWish: true } as const
    expect(happinessOf({ ...fine, ...twice })).toBe(
      happinessOf({ ...usual, ...twice }) + expectedMore,
    )
    const stay = stayOf({ ...fine, ...bothered, plan: "stay" })
    expect(stay?.reasons).toEqual(["ignored", "expectedMore"])
    // What pleases them bothers nobody.
    const pleased = stayOf({ ...fine, madeUp: true, plan: "stay" })
    expect(pleased?.reasons).toEqual(["madeUp"])
  })

  it("does neither any more once they are given a room without one", () => {
    const back = { plan: "complain", room: second, wrong: "bed" } as const
    const moved = given(third, { ...back, fineBed: true })
    expect(moved).not.toHaveProperty("fineBed")
  })

  it("isn't who slept in that room before it came", () => {
    const sleeper: Guest = { ...newcomer, plan: "stay", room: second }
    expect(billOf(sleeper)).toBe(nights * CONFIG.roomPrices[second])
  })
})
