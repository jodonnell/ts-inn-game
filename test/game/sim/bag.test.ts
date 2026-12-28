import { atInn } from "@/src/game/sim/people"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { describe, expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import { stateOf } from "@/src/game/sim/check"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { LootId } from "@/src/outside/town/sim/place"
import {
  NO_ROUNDS,
  outfitted,
  roundsOf,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { at, withFighter, withNight } from "../../outside/town/sim/field"
import { DAY } from "@/src/outside/town/sim/hours"
import { after, atTime, begun, minuteOf, until, withAt, withTown } from "./days"

const press = { ...NO_INPUT, interactPressed: true }
const evening = atTime(begun(["ann", "bob"]), DAY.evening + 10)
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
  town: {
    ...state.town!,
    night: {
      ...state.town!.night!,
      packs: Object.fromEntries(
        Object.entries(packs).map(([id, all]) => [id, packOf(all)]),
      ),
    },
  },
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
  // Who fell in the evening may be up again on the same one.
  const isToday = minuteOf(up) < DAY.evening
  return goingOut(atTime(up, DAY.evening + 10 + (isToday ? 0 : 24 * 60)))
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
    const { starts } = RAID.pistol
    const rounds = { cartridges: 6, shells: 7, nails: 3 }
    const gone = home(
      allDown(out, { ann: ["shotgun"], bob: [] }, at(40, 14), rounds),
    )
    expect(gone.town!.people).toEqual({ ann: atInn(), bob: atInn() })
    const back = nextOut(gone)
    expect(back.town!.night!.packs.ann).toEqual([])
    const { ann } = back.yard!.fighters
    // They always have these with them, and all others are in the bag.
    expect(roundsOf(ann)).toEqual({ ...NO_ROUNDS, cartridges: starts })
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
    expect(whatIn(has.night.packs.ann)).toEqual(["shotgun"])
    // None is lost, and there are none more than before.
    expect(roundsOf(has.yard.fighters.ann)).toEqual({
      ...rounds,
      cartridges: starts + rounds.cartridges,
    })
    expect(has.night.bags).toEqual([])
    expect(stateOf(back, innWorld)).not.toBeNull()
  })

  it("is let in from a friend's window with it", () => {
    const played = until(
      begun(["ann", "bob"]),
      (state) => minuteOf(state) > DAY.evening,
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
