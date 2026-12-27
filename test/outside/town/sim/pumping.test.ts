import { describe, expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isNight } from "@/src/outside/town/sim/check"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import type { TownMap } from "@/src/outside/town/sim/place"
import { TILE } from "@/src/outside/town/sim/place"
import {
  at,
  FIELD,
  played,
  street,
  withFighter,
  withFoe,
  withNight,
  type Street,
} from "./field"

/* The pumps of the gas station: loud for a while, and then there is a can of fuel. */

const pump = (id: string, x: number) => ({
  ...{ id, ...at(x, 12), width: TILE, height: TILE },
  noise: at(x + 1.5, 12.5),
})
const map: TownMap = {
  ...FIELD,
  pumps: [pump("near", 40), pump("other", 46)],
}
const press = { ann: { ...NO_INPUT, interactPressed: true } }
const hold = { ann: { ...NO_INPUT, interactHeld: true } }
const beside = at(40.5, 13.6)
const there = withFighter(street(["ann"], map), beside)
let steps = 0
const after = (from: Street, many: number, inputs = {}) => {
  const all = played(from, many, inputs, { map, first: steps })
  return all.at(-1)!
}
const running = after(there, 1, press)
const { takes, noise } = NIGHT.pump
const carried = ({ night }: Street) => whatIn(night.packs.ann)

describe("a pump", () => {
  it("runs by itself once somebody has started it, and only for who is beside it", () => {
    expect(running.night.pump).toMatchObject({ at: "near" })
    expect(after(there, 1).night.pump).toBeUndefined()
    const far = withFighter(there, at(40.5, 16))
    expect(after(far, 1, press).night.pump).toBeUndefined()
    const gone = withFighter(running, at(10, 10))
    expect(after(gone, 20).night.pump!.ran).toBeGreaterThan(
      running.night.pump!.ran,
    )
  })

  it("gives one can when it is done, to who takes it", () => {
    const early = after(after(running, takes - 20), 1, press)
    expect(carried(early)).toEqual([])
    const full = after(running, takes)
    expect(carried(full)).toEqual([])
    const taken = after(full, 1, press)
    expect(carried(taken)).toEqual(["fuel"])
    // and there is no more that night, from any of them.
    expect(carried(after(taken, takes * 2, press))).toEqual(["fuel"])
    const other = withFighter(taken, at(46.5, 13.6))
    expect(after(other, 1, press).night.pump!.at).toBe("near")
  })

  it("stays full for who has no room for it", () => {
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const full = after(
      withNight(running, { packs: { ann: packOf(tins) } }),
      takes,
    )
    const tried = after(full, 1, press)
    expect(carried(tried)).toEqual(tins)
    const emptied = withNight(tried, { packs: { ann: [] } })
    expect(carried(after(emptied, 1, press))).toEqual(["fuel"])
  })

  it("is done sooner while somebody holds it", () => {
    const [let_, held] = [{}, hold].map(
      (inputs) => after(running, 40, inputs).night.pump!.ran,
    )
    expect(held).toBeGreaterThan(let_ * 1.5)
  })

  it("draws who is near, though they see nobody, and nobody once it is done", () => {
    const foe = at(40.5 + (noise * 0.7) / TILE, 12.5)
    const quiet = withFighter(running, at(10, 28))
    const farAfter = (from: Street) =>
      farBetween(
        after(withFoe(from, foe), 200).yard.foes.foe,
        map.pumps![0].noise,
      )
    expect(farAfter(quiet)).toBeLessThan(farBetween(foe, beside) / 2)
    const full = after(quiet, takes)
    steps = takes
    expect(farAfter(full)).toBeGreaterThan(farBetween(foe, beside) / 2)
    steps = 0
  })

  it("can be told of to a friend's window", () => {
    expect(isNight(there.night)).toBe(true)
    expect(isNight(running.night)).toBe(true)
    expect(isNight({ ...running.night, pump: { at: 3 } })).toBe(false)
  })
})
