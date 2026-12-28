import { describe, expect, it } from "vitest"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { packOf } from "@/src/outside/town/sim/packing"
import {
  stepStreet,
  withMore,
  withoutThem,
  type Street,
} from "@/src/outside/town/sim/stepStreet"
import { at, FIELD, street, withFighter, withNight } from "./field"

/* Who comes out into a street that somebody is in already, and who goes in before the others. */

const OUT_FOR = 30
const run = (from: Street, steps: number, step = 0): Street => {
  let now = from
  for (let i = 0; i < steps; i += 1) now = stepStreet(FIELD, now, step + i, {})
  return now
}
const bob = { id: "bob", meals: [], pack: packOf(["bandage"]) } as const
const going = { step: OUT_FOR, owns: [], places: 8 } as const
const alone = run(withFighter(street(), at(12, 15)), OUT_FOR)
const both = withMore(FIELD, alone, { ...going, players: [bob] })

describe("somebody who comes out later", () => {
  it("is before the inn's door, with what they have", () => {
    const { fighters } = both.yard
    expect(Object.keys(fighters)).toEqual(["ann", "bob"])
    expect(FIELD.home.starts).toContainEqual({
      ...{ x: fighters.bob.x, y: fighters.bob.y },
    })
    expect(both.night.packs.bob).toEqual(bob.pack)
  })

  it("has a minute of their own, and takes nothing of the other's", () => {
    const full = alone.night.outdoors.ann
    expect(outdoorsLeft(both.night, "ann")).toBe(full - OUT_FOR)
    expect(outdoorsLeft(both.night, "bob")).toBe(full)
  })

  it("finds all else as it is: who is there, what lies there, and who hunts", () => {
    expect(both.yard.fighters.ann).toBe(alone.yard.fighters.ann)
    for (const each of ["seed", "foes", "shots"] as const)
      expect(both.yard[each]).toBe(alone.yard[each])
    for (const each of ["seed", "began", "lies", "uncovered", "bags"] as const)
      expect(both.night[each]).toBe(alone.night[each])
  })

  it("doesn't stand where the other one does", () => {
    for (const start of FIELD.home.starts) {
      const there = withFighter(alone, start)
      const { fighters } = withMore(FIELD, there, {
        ...{ ...going, players: [bob] },
      }).yard
      const far = farBetween(fighters.ann, fighters.bob)
      expect(far).toBeGreaterThanOrEqual(2 * YARD.fighter.radius)
    }
  })

  it("comes in time for who fell a moment ago", () => {
    const down = { hearts: 0, down: { since: OUT_FOR, helped: 0 } }
    const lost = run(withFighter(alone, down), 2, OUT_FOR)
    expect(lost.yard.phase.kind).toBe("lost")
    const joined = withMore(FIELD, lost, { ...going, players: [bob] })
    expect(run(joined, 5, OUT_FOR + 2).yard.phase.kind).toBe("fight")
  })
})

describe("somebody who goes in before the other", () => {
  const searches = {
    ann: { spot: "first", since: OUT_FOR },
    bob: { spot: "second", since: OUT_FOR },
  }
  const left = withoutThem(withNight(both, { searches }), ["bob"])

  it("leaves nothing of theirs there", () => {
    expect(JSON.stringify(left)).not.toContain("bob")
  })

  it("changes nothing for who stays", () => {
    expect(left.yard.fighters.ann).toBe(both.yard.fighters.ann)
    expect(left.night.packs.ann).toBe(both.night.packs.ann)
    expect(left.night.searches).toEqual({ ann: searches.ann })
    expect(left.yard.many).toBe(1)
    const later = run(left, NIGHT.goesIn, OUT_FOR)
    expect(later.yard.phase.kind).toBe("fight")
  })
})
