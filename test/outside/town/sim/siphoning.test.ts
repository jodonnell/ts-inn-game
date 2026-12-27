import { describe, expect, it } from "vitest"
import { NO_INPUT } from "@/src/shared/sim/input"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isNight } from "@/src/outside/town/sim/check"
import { FOUND } from "@/src/outside/town/sim/gives"
import { packOf, whatIn } from "@/src/outside/town/sim/packing"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { TILE, type Spot, type TownMap } from "@/src/outside/town/sim/place"
import { fueledCars } from "@/src/outside/town/sim/siphoning"
import { mapOf } from "@/src/outside/town/sim/theMap"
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

/* Fuel out of the cars that stand about: slow and quiet, and only a little of it. */

const { takes, reach, noise, cars: many } = NIGHT.siphon
/** One that is searched too, with its filler at the middle of its south side. */
const car = {
  ...{ id: "car", ...at(40, 12), width: 4 * TILE, height: TILE },
  cap: at(42, 13),
}
const trunk: Spot = {
  ...{ id: "car", ...at(40, 12), width: 4 * TILE, height: TILE },
  ...{ kind: "car", worth: 1, always: "flour" },
}
const map: TownMap = {
  ...FIELD,
  spots: [trunk],
  cars: [car],
}
const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }
const hold = { ...NO_INPUT, interactHeld: true }
const holds = (all: readonly string[] = ["ann"]) =>
  Object.fromEntries(all.map((id) => [id, hold]))
const beside = at(42, 13.6)
const there = withFighter(street(["ann"], map), beside)
const after = (from: Street, steps: number, inputs = {}) =>
  played(from, steps, inputs, { map }).at(-1)!
const carried = ({ night }: Street, id = "ann") => whatIn(night.packs[id])
const siphoned = ({ night }: Street) => night.cars?.car

describe("the cars that have fuel", () => {
  it("are a few each day, and not the same ones", () => {
    const real = mapOf(undefined)
    const days = Array.from({ length: 12 }, (_, seed) =>
      Object.keys(fueledCars(real, seed)),
    )
    for (const each of days) expect(each).toHaveLength(many)
    expect(real.cars!.length).toBeGreaterThan(2 * many)
    expect(new Set(days.map((each) => each.join())).size).toBeGreaterThan(6)
    expect(fueledCars(real, 3)).toEqual(fueledCars(real, 3))
  })

  it("are none in a town without cars", () => {
    expect(street().night.cars).toBeUndefined()
  })
})

describe("getting fuel out of a car", () => {
  it("gives a small can to who holds E there for long enough", () => {
    expect(carried(after(there, takes - 1, holds()))).toEqual([])
    const done = after(there, takes, holds())
    expect(carried(done)).toEqual(["littleFuel"])
    // and that was all there is in it.
    expect(carried(after(done, takes * 2, holds()))).toEqual(["littleFuel"])
  })

  it("keeps what has run out of it already for who comes back", () => {
    const half = after(there, takes / 2, holds())
    const left = after(half, 20)
    expect(siphoned(left)).toBe(siphoned(half))
    expect(carried(after(left, takes / 2, holds()))).toEqual(["littleFuel"])
  })

  it("is only done beside the filler", () => {
    const far = withFighter(there, at(42, 13 + reach / TILE + 0.2))
    expect(siphoned(after(far, 20, holds()))).toBe(0)
  })

  it("needs both hands, and somebody who stands still", () => {
    const walks = { ann: { ...hold, moveX: 1000 } }
    expect(siphoned(after(there, 1, walks))).toBeLessThanOrEqual(1)
    const looks = withNight(there, {
      searches: { ann: { spot: "pack", since: 0, stands: true } },
    })
    expect(siphoned(after(looks, 20, holds()))).toBe(0)
  })

  it("comes before what else is in the car, which is found all the same", () => {
    const inputs = { ann: press }
    expect(after(there, 1, inputs).night.searches.ann).toBeUndefined()
    const front = withFighter(there, at(40.2, 13.6))
    expect(after(front, 1, inputs).night.searches.ann?.spot).toBe("car")
    const dry = after(there, takes, holds())
    expect(after(dry, 1, inputs).night.searches.ann?.spot).toBe("car")
  })

  it("leaves the can there for who has no room for it", () => {
    const tins = Array.from({ length: 8 }, () => "tins" as const)
    const full = withNight(there, { packs: { ann: packOf(tins) } })
    const tried = after(full, takes + 5, holds())
    expect(carried(tried)).toEqual(tins)
    const emptied = withNight(tried, { packs: { ann: [] } })
    expect(carried(after(emptied, 1, holds()))).toEqual(["littleFuel"])
  })

  it("goes no faster for two, and only one of them gets it", () => {
    const both = ["ann", "bob"]
    const two = withFighter(
      withFighter(street(both, map), beside),
      at(42.4, 13.6),
      "bob",
    )
    expect(siphoned(after(two, 10, holds(both)))).toBe(10)
    const done = after(two, takes, holds(both))
    expect([...carried(done), ...carried(done, "bob")]).toEqual(["littleFuel"])
  })

  it("is heard by who is near, but not by those whom a pump draws", () => {
    expect(noise).toBeLessThan(NIGHT.pump.noise / 2)
    const cap = car.cap
    // Behind a car's length of nothing, with their back to it
    const nearer = (far: number) => {
      const foe = { x: cap.x + far, y: cap.y }
      const last = after(withFoe(there, foe), takes - 1, holds())
      return farBetween(last.yard.foes.foe, cap) < 0.8 * farBetween(foe, cap)
    }
    expect(nearer(0.8 * noise)).toBe(true)
    expect(nearer(0.8 * NIGHT.pump.noise)).toBe(false)
  })

  it("gives less than a pump, and takes less room", () => {
    expect(FOUND.littleFuel.size).toBeLessThan(FOUND.fuel.size)
    expect(FOUND.littleFuel.worth).toBeLessThan(FOUND.fuel.worth)
  })

  it("can be told of to a friend's window", () => {
    expect(isNight(there.night)).toBe(true)
    expect(isNight(after(there, 20, holds()).night)).toBe(true)
    for (const wrong of [-1, takes + 1, 0.5, "all"])
      expect(isNight({ ...there.night, cars: { car: wrong } })).toBe(false)
  })
})
