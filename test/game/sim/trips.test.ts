import { describe, expect, it } from "vitest"
import { WARES } from "@/src/outside/town/sim/gives"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { DAY } from "@/src/outside/town/sim/hours"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import type { Town, WholeState } from "@/src/game/sim/state"
import type { Night } from "@/src/outside/town/sim/state"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { CALLER } from "@/src/sim/booked"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { bagIdOf } from "@/src/sim/litter"
import { innWorld } from "@/src/sim/rooms"
import { after, atTime, begun, until, withAt, withTown } from "./days"

/* Out by day as well, and more than once. */

const HOUR = 60
/** On the day after the first, as nothing is right that is before that has begun. */
const noon = atTime(begun(), (24 + 12) * HOUR)
const isOut = ({ yard }: WholeState) => yard !== undefined
const out = until(withAt(noon, innWorld.wayOut!), isOut)

const withNight = (state: WholeState, more: Partial<Night>) =>
  withTown(state, { night: { ...state.town!.night!, ...more } })
/** Home again at once, as one is by the door. */
const home = (state: WholeState) =>
  comeIn(
    innWorld,
    state,
    Object.keys(state.yard!.fighters),
    "home",
    TOWN_CONFIG,
  )
const outAgain = (state: WholeState) => goOut(state, state.town!)
const later = (state: WholeState, minutes: number): WholeState => ({
  ...state,
  step: state.step + Math.round(stepsIn(minutes, TOWN_CONFIG)),
})

describe("the front door", () => {
  const goes = (minute: number) =>
    isOut(after(withAt(atTime(begun(), minute), innWorld.wayOut!), 3))

  it("leads out from getting up until late at night", () => {
    expect(goes(DAY.opens - 30)).toBe(false)
    expect(goes(DAY.opens + 1)).toBe(true)
    expect(goes(DAY.evening)).toBe(true)
    expect(goes(DAY.midnight + 10)).toBe(true)
    expect(goes(DAY.closes - 5)).toBe(true)
    expect(goes(DAY.closes + 1)).toBe(false)
  })

  it("opens as one gets up, and shuts as who is up falls asleep", () => {
    expect(DAY.opens).toBe(TOWN_CONFIG.bedtime.wakeAt)
    expect(DAY.closes).toBe(TOWN_CONFIG.bedtime.falls.at)
  })

  it("cuts off who phones from outside, if one is still on the phone", () => {
    const day = Math.floor(timeOf(noon, TOWN_CONFIG) / (24 * HOUR))
    const { calls, who } = TOWN_CONFIG.bookings
    const at = day * 24 * HOUR + calls.from
    const late = atTime(begun(["ann", "bob"]), (24 + 1) * HOUR + calls.from)
    const [room] = Object.keys(innWorld.guestRooms)
    const call = { at, who: who[0], room }
    const talk = { guest: CALLER, line: "plannerAsks", since: late.step }
    const talking: WholeState = {
      ...late,
      players: late.players.map((each) =>
        each.id === "bob" ? { ...each, talk: talk as typeof each.talk } : each,
      ),
      bookings: { ...late.bookings, day, call },
    }
    const gone = outAgain(talking)
    expect(gone.bookings.call).toBeUndefined()
    expect(stateOf(JSON.parse(JSON.stringify(gone)), innWorld)).not.toBeNull()
  })
})

describe("what was done out there", () => {
  const { night } = out.town!
  const [[spot, all]] = Object.entries(night!.lies).filter(([, lies]) =>
    lies.some(Boolean),
  )
  const [{ id: pump }] = TOWN.pumps!
  const done: WholeState = withNight(out, {
    lies: { ...night!.lies, [spot]: all.map(() => null) },
    uncovered: { [spot]: { shown: all.length, took: 0 } },
    pump: { at: pump, ran: NIGHT.pump.takes, taken: true },
    drops: { "hunter-0": { ...TOWN.people.baker, what: "shells" } },
  })
  const back = home(done)
  const again = outAgain(later(back, HOUR))

  it("stays so for the next trip of that day", () => {
    const { lies, uncovered, pump: used, drops } = again.town!.night!
    expect(lies).toEqual(done.town!.night!.lies)
    expect(uncovered).toEqual(done.town!.night!.uncovered)
    expect(used).toEqual(done.town!.night!.pump)
    expect(Object.values(drops!)).toEqual([
      { ...TOWN.people.baker, what: "shells" },
    ])
  })

  it("stays so past midnight, and over more than two trips", () => {
    const third = outAgain(later(home(again), 12.5 * HOUR))
    expect(third.town!.night!.lies).toEqual(again.town!.night!.lies)
    expect(third.town!.night!.pump).toEqual(again.town!.night!.pump)
  })

  it("is over by the next morning", () => {
    const next = outAgain(later(back, 18 * HOUR)).town!
    expect(next.night!.uncovered).toEqual({})
    expect(next.night!.pump).toBeUndefined()
    expect(next.night!.drops).toBeUndefined()
    expect(Object.values(done.town!.night!.lies).flat()).toContain(null)
    expect(Object.values(next.night!.lies).flat()).not.toContain(null)
  })

  describe("of the fuel in cars", () => {
    const { cars } = night!
    const [half, empty] = Object.keys(cars!)
    const { [empty]: _, ...others } = { ...cars!, [half]: 10 }
    void _
    const siphoned = home(withNight(out, { cars: others }))

    it("has one stay empty until the next morning, and one half empty stay so", () => {
      const second = outAgain(siphoned)
      expect(second.town!.night!.cars).toEqual(others)
      const third = outAgain(later(home(second), HOUR))
      expect(third.town!.night!.cars).toEqual(others)
      const sent = JSON.parse(JSON.stringify(third)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(third)
    })

    it("draws them anew on the next day", () => {
      const next = outAgain(later(siphoned, 18 * HOUR)).town!.night!.cars!
      expect(Object.values(next)).toEqual(
        Array.from({ length: NIGHT.siphon.cars }, () => 0),
      )
    })

    it("has none left if all are empty", () => {
      const none = home(withNight(out, { cars: {} }))
      expect(outAgain(none).town!.night!.cars).toEqual({})
    })
  })

  it("has nobody drop a thing in place of what lies there", () => {
    const { drops, hunters } = again.town!.night!
    expect(hunters!.came).toBeGreaterThan(0)
    for (const id in again.yard!.foes) expect(drops).not.toHaveProperty(id)
  })

  it("isn't the minute outdoors, which is full again", () => {
    const spent = { ann: NIGHT.clock.most - 1 }
    const next = outAgain(home(withNight(out, { spent }))).town!.night!
    expect(next.spent).toEqual({})
    expect(next.outdoors).toEqual({ ann: NIGHT.clock.most })
  })

  it("is longer once the inn has a filter for the mask, and on each trip after that", () => {
    const { most } = NIGHT.clock
    const { outdoors } = WARES.filter
    const lasts = (state: WholeState) => state.town!.night!.outdoors
    // It is made at home, between one trip and the next.
    const first = home(withNight(out, { spent: { ann: most - 1 } }))
    const second = outAgain(withTown(first, { owns: ["filter"] }))
    expect([lasts(out), lasts(second)]).toEqual([
      { ann: most },
      { ann: outdoors },
    ])
    const spent = { ann: outdoors - 1 }
    const third = outAgain(home(withNight(second, { spent })))
    expect(third.town!.nights).toBe(out.town!.nights)
    expect(lasts(third)).toEqual({ ann: outdoors })
    expect(third.town!.night!.spent).toEqual({})
    for (const each of [second, third])
      expect(stateOf(each, innWorld)).toEqual(each)
  })

  it("is another hunt each time, but counts as one night of the town", () => {
    expect(again.yard!.seed).not.toBe(out.yard!.seed)
    expect(again.town!.nights).toBe(out.town!.nights)
    const next = outAgain(later(back, 18 * HOUR))
    expect(next.town!.nights).toBe(out.town!.nights + 1)
  })

  it("has who is shut in there, once scared off, hide until the next day", () => {
    const { captive } = night!
    const hides = (does: "flees" | "hides" | "follows") =>
      home(withNight(out, { captive: { ...captive!, does } }))
    const doesThen = (state: WholeState) => outAgain(state).town!.night!.captive
    expect(doesThen(hides("hides"))).toMatchObject({ does: "hides" })
    expect(doesThen(hides("flees"))).toMatchObject({
      ...{ ...TOWN.people[captive!.who], does: "hides" },
    })
    expect(doesThen(later(hides("hides"), 18 * HOUR))!.does).toBe("waits")
  })

  it("is let in from a friend's window", () => {
    for (const state of [back, again]) {
      const sent = JSON.parse(JSON.stringify(state)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(state)
    }
    const { today } = back.town!
    const night = {
      ...again.town!.night!,
      spent: { ann: 1 + NIGHT.clock.most },
    }
    expect(stateOf(withTown(again, { night }), innWorld)).toBeNull()
    for (const wrong of [
      { ...today, day: -1 },
      { ...today, left: { ...today!.left, uncovered: 3 } },
      { ...today, more: 1 },
    ]) {
      const town = { ...back.town!, today: wrong } as Town
      expect(stateOf({ ...back, town }, innWorld)).toBeNull()
    }
  })
})

describe("who goes out", () => {
  const street = withAt(noon, innWorld.wayOut!)
  const inHand = { kind: "carried", by: "ann" } as const

  it("isn't who only takes a bag to the bin", () => {
    const bags = { [bagIdOf("room-1", 0)]: inHand }
    const there = after({ ...street, bags }, 3)
    expect(isOut(there)).toBe(false)
    const sent = JSON.parse(JSON.stringify(there)) as unknown
    expect(stateOf(sent, innWorld)).toEqual(there)
    // Nor once it is in the bin, until they have been inside again
    const rid = after({ ...there, bags: {} }, 3)
    expect(isOut(rid)).toBe(false)
    const { place } = noon.players[0]
    const inside = after(withAt(rid, place), 1)
    expect(isOut(until(withAt(inside, innWorld.wayOut!), isOut))).toBe(true)
  })

  it("leaves the bed, and whatever they were at", () => {
    const two = atTime(begun(["ann", "bob"]), 25 * HOUR)
    const asleep = {
      ...two,
      players: two.players.map((each) => ({ ...each, inBed: 2 })),
    }
    const gone = goOut(asleep, asleep.town!)
    expect(gone.players.every(({ inBed }) => inBed === undefined)).toBe(true)
  })

  it("puts a loaf in hand back to the others", () => {
    const bread = { day: 3, loaves: 1, wanted: [], had: [] }
    const state = withTown(noon, { bread, carries: ["ann"] })
    const { town } = goOut(state, state.town!)
    expect(town!.bread!.loaves).toBe(2)
    expect(town!.carries).toEqual([])
  })
})
