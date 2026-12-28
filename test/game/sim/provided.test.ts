import { describe, expect, it } from "vitest"
import { AIR } from "@/src/game/sim/air"
import { isAtIt, lackOf } from "@/src/game/sim/residents"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { headsOf, PORTIONS, portionsOf } from "@/src/game/sim/portions"
import { hasNoFood, isDry } from "@/src/game/sim/supplies"
import type { Town, WholeState } from "@/src/game/sim/state"
import { dayOf, timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  BOTH,
  emptied,
  livingHere,
  pressing,
  withAt,
  withTown,
} from "./days"

/*
 * Everybody who lives at the inn has one portion of food and one of water a day, guest or not. There is
 * no kitchen here, so that breakfast takes all of it: see dinner.test.ts for what it leaves.
 */

const HOUR = 60
const KINDS = [
  { what: "food", opened: "opened", lacks: "food", flag: "hungry" },
  { what: "water", opened: "openedWater", lacks: "water", flag: "thirsty" },
] as const
const HEARD = ["armorer", "baker", "sally"] as const

const homes = Object.fromEntries(
  [["ann"], ["ann", "bob"]].map((players) => [
    players.length,
    withTown(
      livingHere(begun(players, 5, false), {
        armorer: { thanked: players },
        baker: { thanked: players },
      }),
      { heard: HEARD },
    ),
  ]),
)
/** The next day at this hour, with so many portions of one, and enough of the other. */
const dayWith = (
  { what, opened }: (typeof KINDS)[number],
  portions: number,
  hour = 5,
  home = homes[1],
): WholeState => {
  const stock = { ...home.town!.stock, food: 5, water: 5 }
  const more: Partial<Town> = {
    stock: { ...stock, [what]: Math.floor(portions / PORTIONS.box) },
    [opened]: portions % PORTIONS.box || undefined,
  }
  return atTime(withTown(home, more), (24 + hour) * HOUR)
}
/** That day after noon, by when everybody has had what there was. */
const afternoon = (state: WholeState): WholeState => {
  const morning = after(after(state, 1), 1)
  const helped = after(atTime(morning, 9.6 * HOUR), 2)
  return after(atTime(helped, 12.1 * HOUR), 2)
}

describe.each([1, 2])("a day at an inn of %i", (many) => {
  describe.each(KINDS)("with $what", (kind) => {
    const { what, lacks, flag } = kind
    const start = dayWith(kind, 0, 5, homes[many])
    const heads = headsOf(start).length

    it("takes a portion for each, guest or not", () => {
      expect(heads).toBeGreaterThan(BOTH.length)
      const later = afternoon(dayWith(kind, heads + 1, 5, homes[many]))
      expect(portionsOf(later.town!, what)).toBe(1)
      for (const who of BOTH) expect(lackOf(later, who)).toBeNull()
      expect(later.guests.some((guest) => guest[flag])).toBe(false)
      expect(stateOf(later, innWorld)).not.toBeNull()
    })

    it("has who gets none say so, and do no work until they have had some", () => {
      const later = afternoon(start)
      const work = after(atTime(later, 14 * HOUR), 1)
      for (const who of BOTH) {
        expect(lackOf(work, who)).toBe(lacks)
        expect(isAtIt(work, who, CONFIG)).toBe(false)
        const { place } = work.town!.residents[who]!
        const said = after(withAt(work, place, "ann"), 1, { ann: pressing })
        const { line } = said.town!.talks.ann
        expect(line).toBe(`${who}Is${what === "food" ? "Hungry" : "Thirsty"}`)
      }
      expect(stateOf(work, innWorld)).not.toBeNull()
      // They don't leave.
      const next = after(atTime(work, 24 * HOUR), 5)
      expect(Object.keys(next.town!.residents)).toHaveLength(2)
      expect(lackOf(next, "baker")).toBe(lacks)
      const fed = after(
        withTown(work, { stock: { ...work.town!.stock, [what]: 1 } }),
        2,
      )
      for (const who of BOTH) expect(lackOf(fed, who)).toBeNull()
    })
  })
})

it("gives water to guests first, and then to whoever lives there", () => {
  const water = KINDS[1]
  const { guests } = dayWith(water, 0)
  const many = guests.filter(({ room }) => room !== null).length
  const later = afternoon(dayWith(water, many + 1))
  expect(later.guests.some(({ thirsty }) => thirsty)).toBe(false)
  expect(BOTH.map((who) => lackOf(later, who))).toEqual([null, "water"])
})

it("counts what is missing by heads, and not by boxes", () => {
  for (const [kind, isShort] of [
    [KINDS[0], hasNoFood],
    [KINDS[1], isDry],
  ] as const) {
    const start = dayWith(kind, 1, 7)
    const heads = headsOf(start).length
    const state = afternoon(start)
    expect(isShort(state, CONFIG)).toBe(true)
    expect(isShort(afternoon(dayWith(kind, heads)), CONFIG)).toBe(false)
  }
})

it("asks nothing of somebody who comes in the afternoon", () => {
  const water = KINDS[1]
  const start = dayWith(water, 0)
  const heads = headsOf(start).length
  const later = afternoon(dayWith(water, heads))
  const [guest] = later.guests.filter(({ room }) => room !== null)
  const today = later.town!.supplied!.day
  const came = {
    ...later,
    guests: [{ ...guest, id: "new", cameOn: today }],
  }
  expect(after(came, 2).guests.some(({ thirsty }) => thirsty)).toBe(false)
})

it("needs light for work, too", () => {
  const noon = after(atTime(homes[1], 14 * HOUR), 1)
  expect(isAtIt(noon, "armorer", CONFIG)).toBe(true)
  const dark: WholeState = { ...noon, power: { out: noon.step, work: 0 } }
  expect(lackOf(dark, "armorer")).toBe("light")
  expect(isAtIt(dark, "armorer", CONFIG)).toBe(false)
})

it("needs good air for work, as guests mind it when it is bad", () => {
  const noon = after(atTime(homes[1], 14 * HOUR), 1)
  const bad = withTown(noon, { air: AIR.badBelow - 10 })
  for (const who of BOTH) {
    expect(lackOf(withTown(noon, { air: AIR.badBelow }), who)).toBeNull()
    expect(lackOf(bad, who)).toBe("air")
    expect(isAtIt(bad, who, CONFIG)).toBe(false)
    const { place } = bad.town!.residents[who]!
    const said = after(withAt(bad, place, "ann"), 1, { ann: pressing })
    expect(said.town!.talks.ann.line).toBe(`${who}InBadAir`)
  }
})

it("keeps those from work who have no room, whatever they had", () => {
  const { livedIn: _, ...rest } = homes[1]
  void _
  expect(lackOf(emptied(rest, "room-3"), "armorer")).toBe("room")
})

it("has who was hungry well again by the next breakfast", () => {
  const hungry = afternoon(dayWith(KINDS[0], 0))
  for (const who of BOTH) expect(lackOf(hungry, who)).toBe("food")
  const stock = { ...hungry.town!.stock, food: 5 }
  // It comes home while nobody has any, on the next day.
  const next = after(atTime(hungry, (48 + 9) * HOUR), 1)
  const fed = after(atTime(withTown(next, { stock }), 9.6 * HOUR), 2)
  expect(portionsOf(fed.town!)).toBeLessThan(5 * PORTIONS.box)
  for (const who of BOTH) expect(lackOf(fed, who)).toBeNull()
})

it("asks nothing for who was brought home on that day, until the next", () => {
  const empty = dayWith(KINDS[0], 0, 13)
  const today = dayOf(timeOf(empty, CONFIG), CONFIG)
  const { armorer } = empty.town!.residents
  const came = withTown(empty, {
    stock: { ...empty.town!.stock, food: 0, water: 0 },
    residents: { armorer: { ...armorer!, since: today + 1 } },
  })
  const later = after(came, 2)
  expect(lackOf(later, "armorer")).toBeNull()
  const next = after(atTime(later, (24 + 13) * HOUR), 2)
  expect(lackOf(next, "armorer")).toBe("food")
})
