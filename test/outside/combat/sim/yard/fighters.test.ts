import { describe, expect, it } from "vitest"
import {
  along,
  farBetween,
  TURN,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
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
const EAST = 0
const WEST = TURN / 2
const { roll, pistol, fighter } = YARD

describe("who walks in the yard", () => {
  it("goes as fast in each direction of the keys, and as the inn's camera has them", () => {
    for (const [moveX, moveY] of [
      ...([
        [1, 0],
        [0, -1],
      ] as const),
      ...([
        [1, 1],
        [-1, 1],
      ] as const),
    ]) {
      const [next] = played(start, 1, { ann: doing({}, { moveX, moveY }) })
      const { x, y } = next.fighters.ann
      expect(Math.sign(x - ann.x)).toBe(moveX)
      expect(Math.sign(y - ann.y)).toBe(moveY)
      expect(farBetween(ann, next.fighters.ann)).toBeCloseTo(fighter.speed, -1)
    }
  })

  it("goes any way that a stick says, whatever keys do, and aims elsewhere", () => {
    const way = 300
    const input = doing({ way, aim: WEST }, { moveX: -1 })
    const [{ fighters }] = played(start, 1, { ann: input })
    expect(Math.abs(wayTo(ann, fighters.ann) - way)).toBeLessThan(3)
    expect(fighters.ann).toMatchObject({ aim: WEST, way, goes: true })
  })

  it("keeps where they aim if nothing is said of it, and stands", () => {
    const [aimed, next] = played(start, 2, (_, step) =>
      step === 0 ? { ann: doing({ aim: 77 }, { moveX: 1 }) } : NOTHING,
    )
    expect(next.fighters.ann).toMatchObject({
      aim: 77,
      x: aimed.fighters.ann.x,
    })
    expect(next.fighters.ann.goes).toBeUndefined()
  })

  it("is stopped by what stands there", () => {
    const things = [
      { kind: "crate" as const, ...{ x: ann.x + 2 * TILE, y: ann.y - TILE } },
    ].map((each) => ({ ...each, width: TILE, height: 2 * TILE }))
    const arena = { ...EMPTY, things }
    const input = { ann: doing({}, { moveX: 1 }) }
    const last = played(start, 40, input, { arena }).at(-1)!
    expect(last.fighters.ann.x).toBe(things[0].x - fighter.radius)
  })
})

describe("a roll", () => {
  const rolls = doing({ rolls: true, aim: WEST, way: EAST })
  const length = roll.steps.reduce((sum, each) => sum + each, 0)
  /** Presses once, and then walks on. */
  const once = (_: unknown, step: number) => ({
    ann: step === 0 ? rolls : doing({ aim: WEST, way: TURN / 4 }),
  })

  it("goes where one walks, further than walking, and can't be turned", () => {
    const all = played(start, roll.steps.length, once)
    const { x, y } = all.at(-1)!.fighters.ann
    expect(x - ann.x).toBe(length)
    expect(y).toBe(ann.y)
    expect(length).toBeGreaterThan(1.4 * fighter.speed * roll.steps.length)
  })

  it("is over then, and one walks on", () => {
    const [last, next] = played(start, roll.steps.length + 1, once).slice(-2)
    expect(last.fighters.ann.rolls).toBeUndefined()
    expect(next.fighters.ann.y).toBeGreaterThan(last.fighters.ann.y)
  })

  it("goes where one walked last if one stands", () => {
    const all = played(start, 3, (_, step) => ({
      ann: step === 0 ? doing({ way: 1000 }) : doing({ rolls: true, aim: 9 }),
    }))
    const [from, to] = [all[0], all[2]].map(({ fighters }) => fighters.ann)
    expect(Math.abs(wayTo(from, to) - 1000)).toBeLessThan(3)
  })

  it("doesn't come again before a short wait is over, but isn't forgotten if asked for late in it", () => {
    const isRolling = (askedAt: number) => {
      const all = played(start, 40, (_, step) => ({
        ann: doing({
          way: EAST,
          ...(step === 0 || step === askedAt ? { rolls: true } : {}),
        }),
      }))
      return all.map(({ fighters }) => fighters.ann.rolls)
    }
    const begins = (askedAt: number) =>
      new Set(isRolling(askedAt).filter((at) => at !== undefined)).size
    const again = roll.steps.length + roll.wait
    expect(begins(4)).toBe(1)
    expect(begins(again - roll.wanted + 1)).toBe(2)
    expect(begins(again)).toBe(2)
    const second = isRolling(again - roll.wanted + 1).at(-1)
    expect(isRolling(again - roll.wanted + 1)).toContain(again + 1)
    expect(second).toBeUndefined()
  })
})

describe("the pistol", () => {
  const shoots = { ann: doing({ shoots: true, aim: EAST }) }

  it("shoots for as long as it is held, at its pace, and where one aims", () => {
    const all = played(start, 2 * pistol.every + 1, shoots)
    const { shots, fighters } = all.at(-1)!
    expect(fighters.ann.fired).toBe(3)
    expect(fighters.ann.rounds).toBe(pistol.rounds - 3)
    for (const { by, way, x } of Object.values(shots)) {
      expect(by).toBe("ann")
      expect(Math.abs(way > TURN / 2 ? way - TURN : way)).toBeLessThanOrEqual(
        pistol.spread,
      )
      expect(x).toBeGreaterThan(ann.x)
    }
    expect(Object.keys(shots)).toEqual(["ann-1", "ann-2", "ann-3"])
  })

  it("reloads by itself once it is empty, and never runs out", () => {
    const steps = pistol.rounds * pistol.every + pistol.reload + 3
    const all = played(start, steps, shoots).map(({ fighters }) => fighters.ann)
    const empty = all.findIndex(({ rounds }) => rounds === 0)
    expect(all[empty].loads).toBeDefined()
    expect(all[empty + pistol.reload - 1].fired).toBe(pistol.rounds)
    expect(all.at(-1)!.fired).toBeGreaterThan(pistol.rounds)
  })

  it("reloads if asked to, but not a full one", () => {
    const reloads = { ann: doing({ reloads: true }) }
    expect(played(start, 1, reloads)[0].fighters.ann.loads).toBeUndefined()
    const [shot] = played(start, 1, shoots)
    const all = played(shot, pistol.reload + 1, reloads, { from: 1 })
    expect(all[0].fighters.ann.loads).toBeDefined()
    expect(all.at(-1)!.fighters.ann.rounds).toBe(pistol.rounds)
  })

  it("doesn't shoot while one rolls, and reloads on meanwhile", () => {
    const all = played(start, 5, (_, step) => ({
      ann: doing({ way: 0, shoots: true, ...(step === 0 && { rolls: true }) }),
    }))
    expect(all.at(-1)!.fighters.ann.fired).toBe(0)
  })

  it("has its shots end after a while, or at what stands in the way", () => {
    const things = [
      {
        ...{ kind: "crate" as const, x: ann.x + 4 * TILE, y: ann.y - TILE },
        ...{ width: TILE, height: 2 * TILE },
      },
    ]
    const once = (_: unknown, step: number) => (step === 0 ? shoots : {})
    const ends = (all: ReturnType<typeof played>) =>
      all.flatMap(({ shots }) => Object.values(shots)).find(({ over }) => over)!
    const inAir = played(start, 60, once)
    const { over } = ends(inAir)
    expect(over).toMatchObject({ on: "air", far: pistol.range })
    expect(inAir.at(-1)!.shots).toEqual({})
    const shot = ends(played(start, 60, once, { arena: { ...EMPTY, things } }))
    expect(shot.over!.on).toBe("thing")
    expect(shot.x + along(shot.way, shot.over!.far).x).toBeCloseTo(
      things[0].x,
      -2,
    )
  })
})

describe("who has brought something of their own", () => {
  const gear = { hearts: 7, speed: 900, rounds: 14 }

  it("walks as fast as that lets them", () => {
    const quick = withFighter(start, { gear })
    const [next] = played(quick, 1, { ann: doing({}, { moveX: 1 }) })
    expect(next.fighters.ann.x - ann.x).toBe(gear.speed)
  })

  it("fills a magazine that is as large as theirs", () => {
    const empty = withFighter(start, { gear, rounds: 1 })
    const steps = pistol.reload + 1
    const input = { ann: doing({ reloads: true }) }
    expect(played(empty, steps, input).at(-1)!.fighters.ann.rounds).toBe(14)
  })

  it("can fill it up again as soon as one is missing from that", () => {
    const [next] = played(withFighter(start, { gear, rounds: 13 }), 1, {
      ann: doing({ reloads: true }),
    })
    expect(next.fighters.ann.loads).toBeDefined()
  })

  it("still has it once they are down", () => {
    const foes = { near: runner(ann.x + TILE / 4, ann.y) }
    const hurt = { ...withFighter(start, { gear, hearts: 1 }), foes }
    const [{ fighters }] = played(hurt, 1)
    expect(fighters.ann.down).toBeDefined()
    expect(fighters.ann.gear).toEqual(gear)
  })
})
