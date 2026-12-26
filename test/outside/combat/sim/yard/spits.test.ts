import { describe, expect, it } from "vitest"
import {
  along,
  farBetween,
  TURN,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { spitAt } from "@/src/outside/combat/sim/yard/spits"
import {
  doing,
  EMPTY,
  played,
  quietYard,
  runner,
  spitter,
  TILE,
  withFighter,
} from "./play"

const start = quietYard()
const { ann } = start.fighters
const { fighter, puddle, spit, roll } = YARD
const kind = YARD.foes.spitter
const withFoe = (foe: Foe, yard: Yard = start): Yard => ({
  ...yard,
  foes: { foe },
})
const WEST = TURN / 2
/** One in the air, on its way to Ann from so far away. */
const flying = (far: number): Yard => ({
  ...start,
  spits: { drop: { x: ann.x + far, y: ann.y, way: WEST, since: 0 } },
})
const hearts = (yard: Yard) => yard.fighters.ann.hearts

describe("a guest who spits", () => {
  it("keeps away from who comes near, and comes closer from afar", () => {
    const after = (tiles: number) => {
      const foe = spitter(ann.x + tiles * TILE, ann.y, { ready: 1000 })
      const { foes, fighters } = played(withFoe(foe), 20).at(-1)!
      return farBetween(foes.foe, fighters.ann) / TILE
    }
    expect(after(3)).toBeGreaterThan(3)
    expect(after(12)).toBeLessThan(12)
  })

  it("gives a sign, and then spits at who stands there, slower than a shot", () => {
    const foe = spitter(ann.x + 6 * TILE, ann.y)
    const all = played(withFoe(foe), kind.warns + 1)
    expect(all[0].foes.foe.does).toBe("warns")
    expect(all.at(-2)!.spits).toEqual({})
    const [drop] = Object.values(all.at(-1)!.spits)
    expect(Math.abs(drop.way - wayTo(foe, ann))).toBeLessThan(20)
    expect(spit.speed).toBeLessThan(YARD.pistol.speed / 2)
  })

  it("doesn't spit at a wall", () => {
    const things = [
      { kind: "crate" as const, ...{ x: ann.x + 3 * TILE, y: ann.y - TILE } },
    ].map((each) => ({ ...each, width: TILE, height: 2 * TILE }))
    const foe = spitter(ann.x + 6 * TILE, ann.y)
    const [{ foes }] = played(
      withFoe(foe),
      1,
      {},
      {
        arena: { ...EMPTY, things },
      },
    )
    expect(foes.foe.does).toBe("walks")
  })
})

describe("acid", () => {
  it("hurts who stands in its way, and leaves a puddle there", () => {
    const all = played(flying(3 * TILE), 30)
    const at = all.findIndex((yard) => hearts(yard) < fighter.hearts)
    expect(hearts(all[at])).toBe(fighter.hearts - 1)
    expect(all[at].spits).toEqual({})
    const [left] = Object.values(all[at].puddles)
    expect(farBetween(left, ann)).toBeLessThan(TILE)
  })

  it("flies on over who rolls through it", () => {
    const yard = flying(3 * TILE)
    // So that they meet in the middle of the roll
    const begins = 5
    const all = played(yard, begins + roll.safe, (_, step) => ({
      ann: doing({ way: 0, ...(step === begins && { rolls: true }) }, {}),
    }))
    const last = all.at(-1)!
    expect(hearts(last)).toBe(fighter.hearts)
    expect(spitAt(last.spits.drop, all.length, YARD).x).toBeLessThan(
      last.fighters.ann.x,
    )
  })

  it("is held up by what stands there, and is a puddle before it", () => {
    const things = [
      { kind: "crate" as const, ...{ x: ann.x + 2 * TILE, y: ann.y - TILE } },
    ].map((each) => ({ ...each, width: TILE, height: 2 * TILE }))
    const arena = { ...EMPTY, things }
    const last = played(flying(5 * TILE), 40, {}, { arena }).at(-1)!
    expect(hearts(last)).toBe(fighter.hearts)
    expect(last.puddles.drop.x).toBeGreaterThanOrEqual(ann.x + 3 * TILE)
  })

  it("falls down at the end of its way", () => {
    const from = { x: ann.x, y: ann.y - 4 * TILE }
    const yard = { ...start, spits: { drop: { ...from, way: 0, since: 0 } } }
    const { puddles } = played(yard, 60).at(-1)!
    const { x, y } = along(0, spit.range)
    expect(puddles.drop).toMatchObject({ x: from.x + x, y: from.y + y })
  })

  it("is gone from the ground after a while, and hurts who stays in it until then", () => {
    const yard = {
      ...start,
      puddles: { pool: { x: ann.x, y: ann.y, since: 0 } },
    }
    const all = played(yard, puddle.lasts + 1)
    expect(hearts(all[fighter.wadesFor - 2])).toBe(fighter.hearts)
    expect(hearts(all[fighter.wadesFor - 1])).toBe(fighter.hearts - 1)
    expect(all.at(-1)!.puddles).toEqual({})
    const walks = { ann: doing({ way: 0 }) }
    expect(hearts(played(yard, 20, walks).at(-1)!)).toBe(fighter.hearts)
  })
})

describe("the last guest", () => {
  const last = (more: Partial<Foe> = {}) =>
    runner(ann.x + 6 * TILE, ann.y, {
      ...{ kind: "last", left: YARD.foes.last.left },
      ...more,
    })
  const all = (foe: Foe) =>
    played(withFighter(withFoe(foe), { hearts: 1000 }), 1200)
  const tricksOf = (yards: Yard[]) =>
    new Set(yards.map(({ foes }) => foes.foe?.trick))

  it("runs, and spits a fan of acid", () => {
    const yards = all(last())
    expect(tricksOf(yards)).toEqual(new Set(["run", "fan"]))
    const most = Math.max(
      ...yards.map(({ spits }) => Object.keys(spits).length),
    )
    expect(most).toBeGreaterThanOrEqual(YARD.foes.last.fan - 1)
  })

  it("spits all round once half of them is gone", () => {
    const yards = all(last({ left: YARD.foes.last.left / 2 - 1 }))
    expect(tricksOf(yards)).toContain("ring")
  })
})
