import { describe, expect, it } from "vitest"
import { beginSpotter } from "@/src/game/sim/spotter/begin"
import { HIDES, lootAt } from "@/src/game/sim/spotter/places"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { tickSpotter } from "@/src/game/sim/spotter/tick"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { mapOf } from "@/src/outside/town/sim/theMap"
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
const takeOne = (state: SpotterState) =>
  step(at(state, lootAt(state.yard.map, state.hunt.loot[0])))
const takeAll = (state: SpotterState): SpotterState =>
  state.hunt.loot.length === 0 ? state : takeAll(takeOne(state))
const doorOf = (state: SpotterState) =>
  middleOf(mapOf(state.yard.map).home.door)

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
    expect(new Set(hunt.loot).size).toBe(3)
    for (const each of hunt.loot) expect(HIDES[each]).toBeDefined()
    expect(hunt.phase).toBe("out")
  })

  it("has all kinds of things lie about, as in the town of the inn", () => {
    const rounds = [1, 2, 3, 4, 5, 6].map(begin)
    const all = new Set(
      rounds.flatMap(({ town }) => Object.values(town!.night!.lies).flat()),
    )
    for (const what of ["bandage", "cartridges", "wood", "money", "tins"])
      expect([...all]).toContain(what)
  })

  it("has things lie elsewhere in another round", () => {
    expect(begin(3).hunt.loot).not.toEqual(begin(4).hunt.loot)
  })

  it("lets the walker take what they stand at", () => {
    const state = begin()
    const [first, ...others] = state.hunt.loot
    expect(step(at(state, lootAt(state.yard.map, first))).hunt.loot).toEqual(
      others,
    )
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

  it("forgives one hit, for a bandage to be of use", () => {
    const { hearts, gear } = beginSpotter({ seed: 5, players: ["p1"] }).yard
      .fighters.p1
    expect(hearts).toBeGreaterThan(1)
    expect(gear?.hearts).toBe(hearts)
  })
})
