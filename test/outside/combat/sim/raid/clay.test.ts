import { describe, expect, it } from "vitest"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { RAID_YARD, stepRaid } from "@/src/outside/combat/sim/raid/step"
import { isYard } from "@/src/outside/combat/sim/yard/check"
import {
  farBetween,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { doing, EMPTY, quietYard, TILE, withFighter } from "../yard/play"

/* The clay one: quick, with only one thing in mind, and gone with one hit. */

const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const EAST = 0

/** One of clay that is after ann already, who looks east. */
const chased = (x: number, y: number, more: Partial<Foe> = {}): Yard => {
  const yard = withFighter(quietYard(), at(10, 20))
  const { ann } = yard.fighters
  const place = at(x, y)
  const clay: Foe = {
    ...{ ...place, kind: "clay", does: "walks", since: 0, ready: 0, left: 1 },
    way: wayTo(place, ann),
    mind: {
      ...huntingAt(place, 0),
      ...{ mood: "chases", at: { x: ann.x, y: ann.y }, saw: 0 },
    },
    ...more,
  }
  return { ...yard, foes: { clay } }
}
const lived = (
  yard: Yard,
  steps: number,
  input: (yard: Yard, step: number) => FightingInput = () => doing(),
): Yard[] => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    now = stepRaid(EMPTY, now, step, { ann: input(now, step) })
    all.push(now)
  }
  return all
}
const isHurt = ({ fighters: { ann } }: Yard) => ann.hurt !== undefined

describe("one of clay", () => {
  it("is faster than who runs from it, and gets them", () => {
    const flees = () => doing({ aim: EAST, way: EAST }, { runs: true })
    const all = lived(chased(4, 20), 100, flees)
    expect(all.some(isHurt)).toBe(true)
  })

  it("gives a sign before it lunges, and its touch hurts only as it does", () => {
    const all = lived(chased(4, 20), 100)
    const hurt = all.findIndex(isHurt)
    const does = all.slice(0, hurt + 1).map(({ foes }) => foes.clay.does)
    expect(does).toContain("warns")
    expect(does.filter((each) => each === "warns").length).toBeGreaterThan(4)
    expect(does.at(-1)).toBe("runs")

    // Right beside her, before it can lunge
    const near = chased(10.4, 20, { ready: 40 })
    expect(lived(near, 39).some(isHurt)).toBe(false)
  })

  it("misses who rolls aside, and is off balance then", () => {
    const { warns } = RAID.hunters.clay
    const all = lived(chased(4, 20), 60, ({ foes: { clay } }, step) =>
      doing({
        aim: EAST,
        way: wayOf(clay.way + TURN / 4),
        rolls: clay.does === "warns" && step - clay.since >= warns - 2,
      }),
    )
    const spent = all.findIndex(({ foes }) => foes.clay.does === "rests")
    expect(spent).toBeGreaterThan(0)
    expect(isHurt(all[spent])).toBe(false)
    const [before, after] = [all[spent], all[spent + 8]].map(
      ({ foes }) => foes.clay,
    )
    expect(after.does).toBe("rests")
    expect(farBetween(before, after)).toBe(0)
  })

  it("is done for with one shot", () => {
    const yard = chased(16, 20)
    const all = lived(yard, 30, (_, step) =>
      doing({ aim: EAST, ...(step === 0 && { fires: true }) }),
    )
    expect(all.at(-1)!.foes).toEqual({})
    expect(all.at(-1)!.burst).toBe(1)
    expect(all.some(isHurt)).toBe(false)
  })

  it("is a foe that another window takes", () => {
    const [yard] = lived(chased(16, 20), 1)
    expect(isYard(JSON.parse(JSON.stringify(yard)))).toBe(true)
  })

  it("goes further in a step than who runs", () => {
    const [one, two] = lived(chased(30, 20), 2).map(({ foes }) => foes.clay)
    const { fighter, paces } = RAID_YARD
    expect(farBetween(one, two)).toBeGreaterThan(
      (1.15 * fighter.speed * paces!.runs) / 100,
    )
  })
})
