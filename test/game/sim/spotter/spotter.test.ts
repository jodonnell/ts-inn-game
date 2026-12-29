import { describe, expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import {
  HIDES,
  LAYOUTS,
  layoutOf,
  PHONES,
} from "@/src/game/sim/spotter/layouts"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { reachableIn, SQUARE } from "@/src/outside/town/sim/reachable"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"

const [WALKER, SPOTTER] = ["p1", "p2"]
const begin = (seed = 3) => beginSpotter({ seed, players: [WALKER, SPOTTER] })
const step = (
  state: SpotterState,
  inputs: Readonly<Record<string, Partial<PlayerInput>>> = {},
) =>
  tickSpotter(
    state,
    Object.fromEntries(
      [WALKER, SPOTTER].map((id) => [id, { ...NO_INPUT, ...inputs[id] }]),
    ),
  )
/** Later in the round, when somebody hunts them. */
const hunted = () => step({ ...begin(), step: HUNT.starts })
/** The walker there, with nobody after them. */
const at = (state: SpotterState, { x, y }: Point): SpotterState => {
  const { yard } = state
  const own = { ...yard.fighters[WALKER], x: Math.round(x), y: Math.round(y) }
  return { ...state, yard: { ...yard, foes: {}, fighters: { [WALKER]: own } } }
}
const takeOne = (state: SpotterState) => step(at(state, state.hunt.loot[0]))
const takeAll = (state: SpotterState): SpotterState =>
  state.hunt.loot.length === 0 ? state : takeAll(takeOne(state))
const doorOf = (state: SpotterState) =>
  middleOf(layoutOf(state.hunt.layout).home.door)

describe("a round for one who walks and one who watches", () => {
  it("gives the walker a while before one comes who hunts them", () => {
    const foesAfter = (steps: number) =>
      Object.keys(step({ ...begin(), step: steps }).yard.foes)
    expect(foesAfter(HUNT.starts - 2)).toEqual([])
    expect(foesAfter(HUNT.starts)).toHaveLength(1)
  })

  it("has only the walker out there, and three things to find", () => {
    const { yard, hunt } = begin()
    expect(Object.keys(yard.fighters)).toEqual([WALKER])
    expect(yard.foes).toEqual({})
    expect(hunt.loot).toHaveLength(3)
    expect(hunt.phase).toBe("out")
  })

  it("has nothing else out there that looks worth fetching", () => {
    const { cars, lies } = begin().town!.night!
    expect(cars).toBeUndefined()
    expect(lies).toEqual({})
  })

  it("has things lie elsewhere in another round", () => {
    expect(begin(3).hunt.loot).not.toEqual(begin(4).hunt.loot)
  })

  it("lets the walker take what they stand at", () => {
    const state = begin()
    const [first, ...others] = state.hunt.loot
    expect(step(at(state, first)).hunt.loot).toEqual(others)
  })

  it("rearranges the world each time that something is taken", () => {
    const state = begin()
    const taken = takeOne(state)
    expect(taken.hunt.layout).not.toBe(state.hunt.layout)
    expect(step(taken).hunt.layout).toBe(taken.hunt.layout)
  })

  it("ends at home, but only with all three", () => {
    const early = begin()
    expect(step(at(early, doorOf(early))).hunt.phase).toBe("out")
    const all = takeAll(early)
    expect(step(at(all, doorOf(all))).hunt.phase).toBe("home")
  })

  it("is lost once the walker lies there", () => {
    const state = begin()
    const { yard } = state
    const lost = {
      ...state,
      yard: { ...yard, phase: { kind: "lost" as const, since: state.step } },
    }
    expect(step(lost).hunt.phase).toBe("lost")
  })

  it("has who hunts come back, however often they are shot", () => {
    const state = hunted()
    const without = { ...state, yard: { ...state.yard, foes: {} } }
    const { yard } = step(without)
    const [foe] = Object.values(yard.foes)
    expect(foe).toBeDefined()
    expect(farBetween(foe, yard.fighters[WALKER])).toBeGreaterThan(10 * 3200)
  })

  it("lets only the spotter ring a phone, which draws who hunts there", () => {
    const state = hunted()
    const [phone] = layoutOf(state.hunt.layout).phones
    const { hunt } = state
    const drone = { ...hunt.drone, ...phone.at, up: 0 }
    const over = { ...state, hunt: { ...hunt, drone } }
    const input = { interactPressed: true }
    const goesTo = ({ yard }: SpotterState) =>
      Object.values(yard.foes)[0].mind?.at
    expect(goesTo(step(over, { [WALKER]: input }))).not.toEqual(phone.at)
    expect(goesTo(step(state, { [SPOTTER]: input }))).not.toEqual(phone.at)
    expect(goesTo(step(over, { [SPOTTER]: input }))).toEqual(phone.at)
  })
})

describe("the ways the world can be", () => {
  it("have things lie at every place that is named, on both sides of the forest", () => {
    const { hides, phones, home } = layoutOf(0)
    expect(hides).toHaveLength(HIDES.length)
    expect(phones).toHaveLength(PHONES.length)
    const [start] = home.starts
    expect(hides.some(({ x }) => x < start.x)).toBe(true)
    expect(hides.some(({ x }) => x > start.x + 50 * 3200)).toBe(true)
  })

  it("never shuts anybody off from home or from what can lie there", () => {
    LAYOUTS.forEach((_, layout) => {
      const map = layoutOf(layout)
      const all = reachableIn(map)
      for (const place of map.hides)
        expect(all.some((each) => farBetween(each, place) < SQUARE)).toBe(true)
    })
  })

  it("has another way open in each", () => {
    const [one, other] = [layoutOf(0), layoutOf(1)].map(
      (map) => new Set(reachableIn(map).map(({ x, y }) => `${x} ${y}`)),
    )
    expect([...one].some((each) => !other.has(each))).toBe(true)
    expect([...other].some((each) => !one.has(each))).toBe(true)
  })
})
