import { describe, expect, it } from "vitest"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { stateOf } from "@/src/game/sim/check"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { bagBeside, laidOut } from "@/src/sim/town/bags"
import { takenUp } from "@/src/sim/town/gives"
import { NIGHT } from "@/src/sim/town/numbers"
import type { LootId } from "@/src/sim/town/place"
import type { Bag } from "@/src/sim/town/state"
import { NO_ROUNDS, outfitted, roundsOf } from "@/src/sim/raid/kit"
import { TOWN } from "@/src/sim/town/theMap"
import { beginStreet, stepStreet, type Street } from "@/src/sim/town/stepStreet"
import { farBetween } from "@/src/sim/yard/geometry"
import { at, FIELD, played, withFighter, withNight } from "./field"
import { DAY } from "@/src/sim/town/hours"
import { after, atTime, begun, minuteOf, until, withAt, withTown } from "./days"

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
      expect(night.packs[id].toSorted()).toEqual(["medicine", "wood"])
      expect(night.bags).toEqual([])
    }
  })

  it("keeps what is too much for a second go", () => {
    const what: LootId[] = ["painting", "silver", "wood", "medicine", "flour"]
    const there = withFighter(withBags([bag({ what })]), beside)
    const { night } = step(there, { ann: press })
    expect(takenUp(night.packs.ann)).toBeLessThanOrEqual(night.places)
    expect(night.packs.ann).toContain("medicine")
    const [left] = night.bags
    expect([...night.packs.ann, ...left.what].toSorted()).toEqual(
      what.toSorted(),
    )
    const again = withNight({ ...there, night }, { packs: { ann: [] } })
    expect(step(again, { ann: press }).night.bags).toEqual([])
  })

  it("isn't reached from afar", () => {
    const there = withBags([bag()])
    expect(bagBeside(there.night, there.yard.fighters.ann)).toBeNull()
    expect(step(there, { ann: press }).night.bags).toHaveLength(1)
  })

  it("has those about who got its owner, and one of them wears the hat", () => {
    const { yard, night } = withBags([bag({ foes: ["spitter", "runner"] })])
    const near = Object.entries(yard.foes).filter(
      ([, foe]) => farBetween(foe, at(30, 15)) < NIGHT.bag.about * 2,
    )
    expect(near.map(([, { kind }]) => kind).toSorted()).toEqual([
      "runner",
      "spitter",
    ])
    expect(Object.values(night.hats)).toEqual(["ann"])
    expect(yard.foes).toHaveProperty(Object.keys(night.hats))
    // Somebody is there even if nobody is known to have done it.
    expect(Object.keys(withBags([bag()]).yard.foes)).toHaveLength(1)
  })
})

const evening = atTime(begun(["ann", "bob"]), DAY.opens + 10)
const goingOut = (state: WholeState) =>
  until(withAt(state, innWorld.wayOut!), ({ yard }) => Boolean(yard))
const out = goingOut(evening)
const NOBODY = { foes: {}, spits: {}, shots: {}, puddles: {} }
/** All are down out there, with this in their backpacks, and these rounds in their pockets. */
const allDown = (
  state: WholeState,
  packs: Readonly<Record<string, readonly LootId[]>>,
  where = at(40, 14),
  rounds = NO_ROUNDS,
): WholeState => ({
  ...state,
  town: { ...state.town!, night: { ...state.town!.night!, packs } },
  yard: {
    ...state.yard!,
    ...NOBODY,
    fighters: Object.fromEntries(
      Object.entries(state.yard!.fighters).map(([id, fighter]) => [
        id,
        {
          ...outfitted(fighter, { arms: [], bandages: 0 }, rounds),
          ...{ ...where, hearts: 0 },
          down: { since: state.step, helped: 0 },
        },
      ]),
    ),
  },
})
const home = (state: WholeState) =>
  until(state, ({ yard }) => yard === undefined, {}, NIGHT.lost + 5)
/** The next evening, without the day between. */
const nextOut = (state: WholeState): WholeState => {
  const up = until(state, ({ players }) =>
    players.every(({ inBed }) => inBed === undefined),
  )
  return goingOut(atTime(up, DAY.opens + 10))
}

describe("who goes down for good", () => {
  const lost = home(allDown(out, { ann: ["silver"], bob: ["flour", "tins"] }))
  const again = nextOut(lost)

  it("leaves all they had with them where they fell, and nothing of the inn", () => {
    expect(lost.town!.bags.map(({ owner, what }) => [owner, what])).toEqual([
      ["ann", ["silver"]],
      ["bob", ["flour", "tins"]],
    ])
    expect(lost.town!.stock).toEqual(out.town!.stock)
    expect(stateOf(lost, innWorld)).not.toBeNull()
  })

  it("finds it there on the next night", () => {
    const { bags } = again.town!.night!
    expect(bags.map(({ what }) => what)).toEqual([
      ["silver"],
      ["flour", "tins"],
    ])
    for (const each of bags)
      expect(farBetween(each, at(40, 14))).toBeLessThan(2 * 3200)
  })

  it("loses weapons and rounds with it, and gets them back whole", () => {
    const rounds = { shells: 7, nails: 3 }
    const gone = home(
      allDown(out, { ann: ["shotgun"], bob: [] }, at(40, 14), rounds),
    )
    expect(gone.town!.kept).toEqual({})
    const back = nextOut(gone)
    expect(back.town!.night!.packs.ann).toEqual([])
    const { ann } = back.yard!.fighters
    expect(roundsOf(ann)).toEqual(NO_ROUNDS)
    expect(ann.rounds).toBeGreaterThan(0)
    // Rounds are left there even by who had nothing else.
    const { bags } = back.town!.night!
    expect(bags.map(({ owner }) => owner)).toEqual(["ann", "bob"])
    const street = { yard: back.yard!, night: back.town!.night! }
    const [mine] = bags
    const beside = withFighter(street, { x: mine.x, y: mine.y })
    const alone = { ...beside, yard: { ...beside.yard, foes: {} } }
    const [has] = [
      stepStreet(TOWN, withNight(alone, { bags: [mine] }), back.step, {
        ann: press,
      }),
    ]
    expect(has.night.packs.ann).toEqual(["shotgun"])
    expect(roundsOf(has.yard.fighters.ann)).toEqual(rounds)
    expect(has.night.bags).toEqual([])
    expect(stateOf(back, innWorld)).not.toBeNull()
  })

  it("is let in from a friend's window with it", () => {
    const played = until(
      begun(["ann", "bob"]),
      (state) => minuteOf(state) > DAY.opens,
    )
    const { bags } = lost.town!
    const state = goingOut(withTown(played, { bags }))
    expect(state.town!.night!.bags).toHaveLength(2)
    expect(stateOf(state, innWorld)).not.toBeNull()
  })

  it("has lost it for good if they go down again, or come home without it", () => {
    const twice = home(allDown(again, { ann: ["wood"], bob: [] }))
    expect(twice.town!.bags.map(({ what }) => what)).toEqual([["wood"]])
    const nothing = home(allDown(again, { ann: [], bob: [] }))
    expect(nothing.town!.bags).toEqual([])
  })

  it("has it again next night if nobody has been out", () => {
    expect(after(lost, 300).town!.bags).toHaveLength(2)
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
