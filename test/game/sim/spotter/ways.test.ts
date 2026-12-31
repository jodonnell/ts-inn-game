import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/spotter/check"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { isBolting, laidParcels } from "@/src/game/sim/spotter/ways"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import {
  blockAt,
  CROSSINGS,
  isOnLane,
} from "@/src/outside/town/sim/map/twisted"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { Point } from "@/src/shared/sim/places"
import { beginOut } from "./out"

/* What goes on along the ways between the places besides the car: animals, and parcels that lie there. */

const TILE = 3200
const begun = beginOut()
const LANE = CROSSINGS[4]
const by = (at: Point, x: number, y = 0): Point => ({
  ...{ x: Math.round(at.x + x * TILE), y: Math.round(at.y + y * TILE) },
})
type Hunt = SpotterState["hunt"]
/** The walker there, with nothing about but what is asked for. */
const at = (where: Point, hunt: Partial<Hunt>): SpotterState => {
  const { p1 } = begun.yard.fighters
  return {
    ...begun,
    refuge: { ...begun.refuge, since: begun.step + 1e6 },
    yard: { ...begun.yard, foes: {}, fighters: { p1: { ...p1, ...where } } },
    hunt: {
      ...{ ...begun.hunt, shiftsFrom: 1e6, slowFrom: 1e6, carFrom: 1e6 },
      ...{ traps: [], animals: [], ...hunt },
    },
  }
}
const played = (
  state: SpotterState,
  steps: number,
  input: PlayerInput = NO_INPUT,
  each: (state: SpotterState) => void = () => {},
): SpotterState => {
  let next = state
  for (let i = 0; i < steps; i += 1) {
    next = tickSpotter(next, { p1: input })
    each(next)
  }
  return next
}
const withFoe = (state: SpotterState, id: string, where: Point) => {
  const foe = hunterOf("clay", where, 0, state.step)
  const mind = { ...foe.mind!, senses: "hears" as const }
  const foes = { [id]: { ...foe, mind } }
  return { ...state, yard: { ...state.yard, foes } }
}
describe("animals", () => {
  it("stand by the lanes all over the town, and stay while nobody is near", () => {
    const { animals } = begun.hunt
    expect(animals.length).toBe(HUNT.animals.many)
    for (const each of animals) expect(blockAt(begun.yard.map, each)).toBe(-1)
    const animal = by(LANE, 12, 3)
    const after = played(at(LANE, { animals: [animal] }), 40)
    expect(after.hunt.animals).toEqual([animal])
  })

  it("bolt from the walker, and from who hunts, which gives that one away", () => {
    const animal = by(LANE, 4, 0)
    const near = played(at(LANE, { animals: [animal] }), 10).hunt.animals[0]
    expect(isBolting(near)).toBe(true)
    expect(farBetween(near, LANE)).toBeGreaterThan(farBetween(animal, LANE))
    const other = by(LANE, 14, 3)
    const hunted = withFoe(at(LANE, { animals: [other] }), "it", by(other, 5))
    expect(isBolting(played(hunted, 3).hunt.animals[0])).toBe(true)
  })

  it("are somewhere else later, where nobody sees them come", () => {
    const state = at(LANE, { animals: [by(LANE, 4)] })
    const [after] = played(state, HUNT.animals.bolts + 5).hunt.animals
    expect(isBolting(after)).toBe(false)
    expect(farBetween(after, LANE)).toBeGreaterThan(HUNT.sight)
  })
})

describe("parcels", () => {
  it("lie on the lanes, others on each trip, and can be taken up", () => {
    const drops = begun.town!.night!.drops!
    const all = Object.values(drops)
    expect(all).toHaveLength(HUNT.parcels.many)
    for (const each of all) expect(isOnLane(each)).toBe(true)
    expect(laidParcels(6, begun.step, LANE)).not.toEqual(drops)
    const [id, parcel] = Object.entries(drops).find(
      ([, { what }]) => what !== "cartridges",
    )!
    const state = at(parcel, {})
    const after = tickSpotter(state, {
      p1: { ...NO_INPUT, interactPressed: true },
    })
    expect(after.town!.night!.drops).not.toHaveProperty(id)
    expect(after.town!.night!.packs.p1.length).toBeGreaterThan(
      state.town!.night!.packs.p1.length,
    )
  })
})

it("is taken from the other window as it is, and nothing else is", () => {
  const state = played(at(LANE, { carFrom: 0, animals: [by(LANE, 4)] }), 5)
  expect(state.hunt.car).not.toBeNull()
  expect(stateOf(JSON.parse(JSON.stringify(state)))).toEqual(state)
  const car = { ...state.hunt.car, way: "north" }
  for (const wrong of [{ animals: [{ x: "1" }] }, { car }])
    expect(stateOf({ ...state, hunt: { ...state.hunt, ...wrong } })).toBeNull()
})
