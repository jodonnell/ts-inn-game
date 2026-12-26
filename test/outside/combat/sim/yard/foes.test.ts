import { describe, expect, it } from "vitest"
import { farBetween, TURN, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import {
  doing,
  EMPTY,
  NOTHING,
  played,
  quietYard,
  runner,
  TILE,
  withFighter,
} from "./play"

const start = quietYard()
const { ann } = start.fighters
const { push, fighter } = YARD
const kind = YARD.foes.runner
const shoots = { ann: doing({ shoots: true, aim: 0 }) }
const withFoe = (foe: Foe, yard: Yard = start): Yard => ({
  ...yard,
  foes: { ...yard.foes, foe },
})
/** Nobody runs yet. */
const tired = { ready: 10_000 }

describe("a shot that meets a guest", () => {
  const foe = runner(ann.x + 4 * TILE, ann.y, tired)

  it("hurts them, pushes them back, and is over there", () => {
    const all = played(withFoe(foe), 12, (_, step) =>
      step === 0 ? shoots : NOTHING,
    )
    const at = all.findIndex(({ foes }) => foes.foe.left < foe.left)
    const [before, hit, after] = all.slice(at - 1).map(({ foes }) => foes.foe)
    expect(hit).toMatchObject({ left: foe.left - 1, hit: at + 1 })
    expect(before.x).toBeLessThan(foe.x)
    expect(after.x).toBeGreaterThan(before.x)
    expect(all.at(-1)!.foes.foe.left).toBe(foe.left - 1)
    expect(Object.values(all[at].shots)[0].over?.on).toBe("foe")
  })

  it("has them burst after a few, one after another who stand in a row", () => {
    const yard = withFoe(foe)
    const two = {
      ...yard,
      foes: { ...yard.foes, other: runner(ann.x + 7 * TILE, ann.y, tired) },
    }
    const all = played(two, 80, shoots)
    const first = all.findIndex(({ foes }) => !foes.foe)
    expect(all[first].foes.other).toBeDefined()
    expect(all[first].burst).toBe(1)
    expect(all.at(-1)).toMatchObject({ foes: {}, burst: 2 })
    expect(all.at(-1)!.fighters.ann.hearts).toBe(fighter.hearts)
  })

  it("meets them even right in front of the pistol", () => {
    const [{ foes }] = played(
      withFoe(runner(ann.x + 0.4 * TILE, ann.y, tired)),
      1,
      shoots,
    )
    expect(foes.foe.left).toBe(foe.left - 1)
  })

  it("doesn't push them for ever", () => {
    const pushed = { ...foe, push: { x: push.first, y: 0 } }
    expect(played(withFoe(pushed), 10).at(-1)!.foes.foe.push).toBeUndefined()
  })
})

describe("a guest who runs", () => {
  const far = (yard: Yard, id = "foe") =>
    farBetween(yard.foes[id], yard.fighters.ann)

  it("shambles closer, slower than one walks", () => {
    const all = played(withFoe(runner(ann.x + 9 * TILE, ann.y)), 20)
    expect(far(all[19])).toBeLessThan(far(all[0]))
    expect(kind.speed).toBeLessThan(fighter.speed / 2)
  })

  it("gives a sign first, then runs where one was, and has to rest", () => {
    const foe = runner(ann.x + 5 * TILE, ann.y)
    const steps = kind.warns + kind.run.steps + 4
    // Who walks away to the side as soon as they set off isn't met.
    const all = played(withFoe(foe), steps, ({ foes }) =>
      foes.foe.does === "runs"
        ? { ann: doing({}, { moveY: 1 }) }
        : { ann: doing() },
    )
    const does = all.map(({ foes }) => foes.foe.does)
    expect([...new Set(does)]).toEqual(["warns", "runs", "rests"])
    expect(does.filter((each) => each === "warns")).toHaveLength(kind.warns)
    const ways = new Set(
      all
        .filter(({ foes }) => foes.foe.does === "runs")
        .map(({ foes }) => foes.foe.way),
    )
    expect(ways.size).toBe(1)
    expect(all.at(-1)!.fighters.ann.hearts).toBe(fighter.hearts)
    expect(kind.run.speed).toBeGreaterThan(fighter.speed)
  })

  it("hurts who stays, once, and leaves them alone for a moment", () => {
    const foe = runner(ann.x + 4 * TILE, ann.y)
    const all = played(withFoe(foe), 60)
    const hurt = all.findIndex(
      ({ fighters }) => fighters.ann.hearts < fighter.hearts,
    )
    expect(hurt).toBeGreaterThan(0)
    expect(all[hurt].fighters.ann.hurt).toBe(hurt + 1)
    const later = all[hurt + fighter.spared - 1]
    expect(later.fighters.ann.hearts).toBe(fighter.hearts - 1)
  })

  it("does nothing to who rolls through them", () => {
    const foe = runner(ann.x + 1.4 * TILE, ann.y, tired)
    const rolls = { ann: doing({ rolls: true, way: 0 }) }
    const all = played(withFoe(foe), YARD.roll.steps.length, rolls)
    expect(all.at(-1)!.fighters.ann.x).toBeGreaterThan(all.at(-1)!.foes.foe.x)
    expect(all.at(-1)!.fighters.ann.hearts).toBe(fighter.hearts)
  })

  it("stops at what stands in their way, and is dazed", () => {
    const things = [
      { kind: "crate" as const, ...{ x: ann.x + 3 * TILE, y: ann.y - TILE } },
    ].map((each) => ({ ...each, width: TILE, height: 2 * TILE }))
    const foe = runner(ann.x + 6 * TILE, ann.y, {
      ...{ does: "runs", way: TURN / 2 },
    })
    const arena = { ...EMPTY, things }
    const all = played(withFoe(foe), 12, {}, { arena })
    expect(all.at(-1)!.foes.foe.does).toBe("rests")
  })

  it("finds the way round what is between", () => {
    const things = [
      { kind: "cart" as const, x: ann.x + 2 * TILE, y: ann.y - 3 * TILE },
    ].map((each) => ({ ...each, width: TILE, height: 6 * TILE }))
    const foe = runner(ann.x + 5 * TILE, ann.y, tired)
    const all = played(withFoe(foe), 200, {}, { arena: { ...EMPTY, things } })
    expect(Math.min(...all.map((yard) => far(yard)))).toBeLessThan(TILE)
  })

  it("goes for who is nearest, and not for who is down", () => {
    const two = quietYard(["ann", "bob"])
    const { bob } = two.fighters
    const foe = runner(ann.x - 4 * TILE, ann.y, tired)
    const wayOfFoe = (yard: Yard) =>
      played(withFoe(foe, yard), 1)[0].foes.foe.way
    expect(wayOfFoe(two)).toBe(wayTo(foe, ann))
    const above = withFighter(two, { y: bob.y - 4 * TILE }, "bob")
    const down = withFighter(above, {
      ...{ hearts: 0, down: { since: 0, helped: 0 } },
    })
    expect(wayOfFoe(down)).toBe(wayTo(foe, down.fighters.bob))
  })

  it("doesn't stand in another", () => {
    const yard = withFoe(runner(ann.x + 6 * TILE, ann.y, tired))
    const other = runner(ann.x + 6 * TILE + 100, ann.y + 50, tired)
    const { foes } = played({ ...yard, foes: { ...yard.foes, other } }, 30).at(
      -1,
    )!
    expect(farBetween(foes.foe, foes.other)).toBeGreaterThan(kind.radius)
  })
})
