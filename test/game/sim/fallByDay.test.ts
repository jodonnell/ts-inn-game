import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { DAY } from "@/src/outside/town/sim/hours"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"
import { besideBeds } from "@/src/game/sim/places"
import { keptSeatsOf } from "@/src/game/sim/residents"
import { freeBedIn } from "@/src/sim/bedtime"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { roomAt } from "@/src/sim/world"
import {
  after,
  atTime,
  begun,
  hidden,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* Falling out there by day: one wakes up in bed some hours later, and the day goes on. */

const HOUR = 60
const NOON = (24 + 12) * HOUR
const isHome = ({ yard }: WholeState) => yard === undefined
const isUp = ({ players }: WholeState) =>
  players.every(({ inBed }) => inBed === undefined)
const minutes = (from: WholeState, to: WholeState) =>
  timeOf(to, TOWN_CONFIG) - timeOf(from, TOWN_CONFIG)

/** These are down out there, with wood on them, and all others stand in the inn's door. */
const fallen = (
  minute: number,
  players: readonly string[],
  down: readonly string[] = players,
): WholeState => {
  const state = atTime(begun(players), minute)
  const out = hidden(goOut(state, state.town!))
  const yard = out.yard!
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, each]) => [
      id,
      down.includes(id)
        ? { ...each, hearts: 0, down: { since: out.step, helped: 0 } }
        : { ...each, ...middleOf(TOWN.home.door) },
    ]),
  )
  const packs = Object.fromEntries(players.map((id) => [id, packOf(["wood"])]))
  const night = {
    ...out.town!.night!,
    leaves: Object.fromEntries(players.map((id) => [id, 0])),
    packs,
  }
  return { ...withTown(out, { night }), yard: { ...yard, fighters } }
}
/** Until all are: whoever is left there with nobody up lies there for a moment. */
const comeHome = (state: WholeState) =>
  until(state, isHome, {}, NIGHT.leaves + NIGHT.lost + 10)

describe.each([[["ann"]], [["ann", "bob"]]])("%s, all down", (players) => {
  const home = comeHome(fallen(NOON, players))
  const awake = until(home, isUp)

  it("are in bed first, and up again three hours later", () => {
    for (const { inBed } of home.players) expect(inBed).toBeDefined()
    expect(minutes(home, awake)).toBeGreaterThanOrEqual(DAY.sleeps)
    expect(minutes(home, awake)).toBeLessThan(DAY.sleeps + 15)
    expect(DAY.sleeps).toBe(3 * HOUR)
  })

  it("doesn't have to wait long for it", () => {
    let steps = 0
    until(home, (state) => ((steps += 1), isUp(state)))
    expect(steps / TOWN_CONFIG.stepsPerSecond).toBeLessThan(5)
  })

  it("don't get up before", () => {
    const inputs = Object.fromEntries(players.map((id) => [id, pressing]))
    expect(isUp(after(home, 5, inputs))).toBe(false)
  })

  it("has the generator burn all that time", () => {
    const burnt = home.town!.tank - awake.town!.tank
    // Fewer guests burn less
    const least = 4 * (awake.step - home.step)
    expect(burnt).toBeGreaterThanOrEqual(least)
  })

  it("have their suitcase lie there on the next trip, and only on that", () => {
    expect(home.town!.bags.map(({ owner }) => owner)).toEqual(players)
    const next = goOut(awake, awake.town!)
    expect(next.town!.night!.bags).toHaveLength(players.length)
    expect(next.town!.today!.trips).toBe(2)
    expect(next.town!.bags).toEqual([])
  })

  it("are let in from a friend's window", () => {
    for (const state of [home, awake]) {
      const sent = JSON.parse(JSON.stringify(state)) as unknown
      expect(stateOf(sent, innWorld)).toEqual(state)
    }
  })
})

it("is bed until the morning for who would wake up after midnight", () => {
  const home = comeHome(fallen((24 + 22) * HOUR, ["ann"]))
  const awake = until(home, isUp)
  expect(minutes(home, awake)).toBeGreaterThan(7 * HOUR)
  expect(minutes(home, awake)).toBeLessThan(8.5 * HOUR)
})

describe("one of two who is left down out there", () => {
  const home = comeHome(fallen(NOON, ["ann", "bob"], ["bob"]))
  const [ann, bob] = home.players

  it("is in bed, while the other one is in the lobby", () => {
    expect(ann.inBed).toBeUndefined()
    expect(bob.inBed).toBeDefined()
    // Only what she carried came in.
    const { packs } = home.town!
    expect([packs.ann, packs.bob].map(whatIn)).toEqual([["wood"], []])
  })

  it("wakes up three hours later, at the usual pace of the day, and not by a key", () => {
    const steps = Math.ceil(stepsIn(DAY.sleeps, TOWN_CONFIG))
    const before = after(home, steps - 5, { bob: pressing })
    expect(before.step).toBe(home.step + steps - 5)
    expect(before.players[1].inBed).toBeDefined()
    expect(after(before, 10).players[1].inBed).toBeUndefined()
  })

  it("doesn't keep the other from going out meanwhile", () => {
    const there = after(withAt(home, innWorld.wayOut!, "ann"), 2)
    expect(Object.keys(there.yard!.fighters)).toEqual(["ann"])
    expect(there.players[1]).toEqual(bob)
  })

  it("lets the other rest until then", () => {
    const rests = after(withTown(home, { rests: ["ann"] }), 1)
    expect(rests.step - home.step).toBeGreaterThan(1)
    let steps = 0
    until(rests, (state) => ((steps += 1), isUp(state)))
    expect(steps / TOWN_CONFIG.stepsPerSecond).toBeLessThan(5)
  })
})

it("keeps who fell late in bed until the morning, also while the other is up", () => {
  const late = comeHome(fallen((24 + 22) * HOUR, ["ann", "bob"], ["bob"]))
  const tried = after(late, 5, { bob: pressing })
  expect(tried.players[0].inBed).toBeUndefined()
  expect(tried.players[1].inBed).toBeDefined()
})

it("leaves a bed for the other, whoever of them fell", () => {
  for (const down of ["ann", "bob"]) {
    const late = comeHome(fallen((24 + 22) * HOUR, ["ann", "bob"], [down]))
    const [{ place }] = late.players.filter(({ inBed }) => inBed !== undefined)
    expect(place).toEqual(besideBeds(innWorld)[0])
    const room = roomAt(innWorld, place)
    expect(freeBedIn(innWorld, late, room, TOWN_CONFIG)!.kind).toBe("daybed")
  }
})

it("gives nobody the seat of who waits to be listened to, while all sleep", () => {
  const { teller, ...town } = begun().town!
  const seat = "somebody's"
  const state = begun()
  const guests = state.guests.map((each) =>
    each.id === teller ? { ...each, seat } : each,
  )
  const { keptSeats } = keptSeatsOf({ ...town, teller }, guests)
  expect(keptSeats).toContain(seat)
})

it("has somebody rest only once, however often they press at the bed", () => {
  const noon = withAt(
    atTime(begun(["ann", "bob"]), (24 + 12) * 60),
    besideBeds(innWorld)[0],
    "ann",
  )
  const rests = after(noon, 3, { ann: pressing })
  expect(rests.town!.rests).toEqual(["ann"])
  expect(stateOf(JSON.parse(JSON.stringify(rests)), innWorld)).not.toBeNull()
})
