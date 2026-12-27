import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { bagBeside, laidOut } from "@/src/outside/town/sim/bags"
import { takenUp } from "@/src/outside/town/sim/gives"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Bag } from "@/src/outside/town/sim/state"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { isHunter } from "@/src/outside/combat/sim/raid/moods"
import { beginStreet, type Street } from "@/src/outside/town/sim/stepStreet"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { at, FIELD, played, withFighter, withNight } from "./field"

const press = { ...NO_INPUT, interactPressed: true }
const bag = (more: Partial<Bag> = {}): Bag => ({
  ...{ ...at(30, 15), owner: "ann", what: ["wood", "medicine"], foes: [] },
  ...more,
})
const withBags = (bags: readonly Bag[], players = ["ann"]): Street =>
  beginStreet(FIELD, {
    ...{ seed: 1, step: 0, places: 8, isBakerHome: true, owns: [], bags },
    players: players.map((id) => ({ id, meals: [] })),
  })
const beside = at(30.5, 15.5)
const step = (from: Street, inputs: Inputs) => played(from, 1, inputs).at(-1)!

describe("a bag in the street", () => {
  it("gives back all on one press, to either of the two", () => {
    for (const id of ["ann", "bob"]) {
      const there = withFighter(withBags([bag()], ["ann", "bob"]), beside, id)
      const { night } = step(there, { [id]: press })
      expect(whatIn(night.packs[id]).toSorted()).toEqual(["medicine", "wood"])
      expect(night.bags).toEqual([])
    }
  })

  it("keeps what is too much for a second go", () => {
    const what: LootId[] = ["painting", "silver", "wood", "medicine", "flour"]
    const there = withFighter(withBags([bag({ what })]), beside)
    const { night } = step(there, { ann: press })
    expect(takenUp(whatIn(night.packs.ann))).toBeLessThanOrEqual(night.places)
    expect(whatIn(night.packs.ann)).toContain("medicine")
    const [left] = night.bags
    expect([...whatIn(night.packs.ann), ...left.what].toSorted()).toEqual(
      what.toSorted(),
    )
    const again = withNight({ ...there, night }, { packs: { ann: [] } })
    expect(step(again, { ann: press }).night.bags).toEqual([])
  })

  it("gives back all that was in a full backpack to who has nothing", () => {
    const what: LootId[] = ["coffee", "wood", "tins", "painting"]
    const there = withFighter(withBags([bag({ what })]), beside)
    const { night } = step(there, { ann: press })
    expect(whatIn(night.packs.ann).toSorted()).toEqual(what.toSorted())
  })

  it("has to wait for who has no gap for what is in it", () => {
    const there = withFighter(withBags([bag({ what: ["painting"] })]), beside)
    const messy = [
      { what: "tins", x: 1, y: 0 },
      { what: "tins", x: 2, y: 1 },
    ] as const
    const no = step(withNight(there, { packs: { ann: messy } }), { ann: press })
    expect(no.night.bags).toHaveLength(1)
    const tidy = { packs: { ann: packOf(["tins", "tins"]) } }
    expect(step(withNight(there, tidy), { ann: press }).night.bags).toEqual([])
  })

  it("isn't reached from afar", () => {
    const there = withBags([bag()])
    expect(bagBeside(there.night, there.yard.fighters.ann)).toBeNull()
    expect(step(there, { ann: press }).night.bags).toHaveLength(1)
  })

  it("is kept by those who got its owner, and one of them wears the hat", () => {
    const { yard, night } = withBags([bag({ foes: ["glazed", "clay"] })])
    const near = Object.entries(yard.foes).filter(
      ([, foe]) => farBetween(foe, at(30, 15)) < NIGHT.bag.about * 2,
    )
    expect(near.map(([, { kind }]) => kind).toSorted()).toEqual([
      "clay",
      "glazed",
    ])
    expect(Object.values(night.hats)).toEqual(["ann"])
    expect(yard.foes).toHaveProperty(Object.keys(night.hats))
    // Somebody is there even if nobody is known to have done it.
    expect(Object.keys(withBags([bag()]).yard.foes)).toHaveLength(1)
  })

  it("is kept by hunters too if somebody else was there, as on nights of before", () => {
    const old = bag({ foes: ["spitter", "runner", "hider"] })
    const foes = Object.values(withBags([old]).yard.foes)
    expect(foes.length).toBeGreaterThan(0)
    expect(foes.every(({ kind }) => isHunter(kind))).toBe(true)
  })

  it("has them stay about it while they know of nobody, but not at the inn's door", () => {
    const begun = withBags([bag({ ...at(40, 15), foes: ["glazed", "clay"] })])
    const [first] = FIELD.home.starts
    const far = { x: first.x, y: 28 * 3200 }
    const all = played(withFighter(begun, far), 20 * 20)
    for (const foe of Object.values(all.at(-1)!.yard.foes))
      expect(farBetween(foe, at(40, 15))).toBeLessThan(3 * NIGHT.bag.about)
    const near = withBags([bag({ ...at(8, 15), foes: ["glazed"] })])
    const [keeper] = Object.values(near.yard.foes)
    expect(farBetween(keeper, first)).toBeGreaterThan(NIGHT.hunters.door)
  })

  it("leaves no more than ten of them about in the town", () => {
    const { baker, home } = { ...TOWN.people, home: TOWN.home.starts[0] }
    const bags = [baker, home].map((place) =>
      bag({ ...place, foes: ["clay", "clay", "glazed"] }),
    )
    const { yard, night } = beginStreet(TOWN, {
      ...{ seed: 1, step: 0, places: 8, isBakerHome: true, owns: [], bags },
      players: ["ann", "bob"].map((id) => ({ id, meals: [] })),
    })
    expect(Object.keys(yard.foes).length).toBeLessThanOrEqual(10)
    expect(Object.keys(night.hats)).toHaveLength(2)
  })
})

it("lies where one can get to, if somebody fell in a corner", () => {
  const [wall] = FIELD.spots
  const inside = { x: wall.x + 1600, y: wall.y + 1600 }
  const map = { ...FIELD, things: [wall] }
  const [there] = laidOut(map, [bag(inside)])
  expect(farBetween(there, inside)).toBeGreaterThan(1600)
  expect(farBetween(there, inside)).toBeLessThan(3 * 3200)
  // Behind a wall all along, nobody gets to it either.
  const closed = { ...wall, ...at(24, 0), height: FIELD.size.height }
  const [before] = laidOut({ ...FIELD, things: [closed] }, [bag()])
  expect(before.x).toBeLessThan(closed.x)
})
