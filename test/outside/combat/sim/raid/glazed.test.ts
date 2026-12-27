import { describe, expect, it } from "vitest"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { stepRaid } from "@/src/outside/combat/sim/raid/step"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import { isYard } from "@/src/outside/combat/sim/yard/check"
import {
  farBetween,
  TURN,
  turned,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { createYardWatch } from "@/src/outside/combat/sim/yard/happenings"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import type { Foe, Yard } from "@/src/outside/combat/sim/yard/state"
import { doing, EMPTY, quietYard, TILE, withFighter } from "../yard/play"

/* The Glazed: polite, empty, and with a handgun. */

const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE })
const NORTH = (3 * TURN) / 4

/** One of the Glazed who has seen ann already, so far to the east of her. */
const facing = (far: number, more: Partial<Foe> = {}): Yard => {
  const yard = withFighter(quietYard(), at(8, 20))
  const { ann } = yard.fighters
  const place = at(8 + far, 20)
  const glazed: Foe = {
    ...{ ...place, kind: "glazed", does: "walks", since: 0, ready: 0, left: 1 },
    way: wayTo(place, ann),
    mind: {
      ...huntingAt(place, 0),
      ...{ mood: "chases", at: { x: ann.x, y: ann.y }, saw: 0 },
    },
    ...more,
  }
  return { ...yard, foes: { glazed } }
}
const lived = (
  yard: Yard,
  steps: number,
  input: (yard: Yard, step: number) => FightingInput = () => doing(),
  arena: Arena = EMPTY,
): Yard[] => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    now = stepRaid(arena, now, step, { ann: input(now, step) })
    all.push(now)
  }
  return all
}
const isHurt = ({ fighters: { ann } }: Yard) => ann.hurt !== undefined
const isShot = ({ spits }: Yard) => Object.keys(spits).length > 0
const wall = (x: number, low?: true): Arena => {
  const thing = { ...at(x, 0), width: TILE / 2, height: 40 * TILE }
  const things = [{ ...thing, kind: "wall" }] as never
  return { ...EMPTY, things, ...(low && { stops: [], sight: [] }) }
}

describe("one of the Glazed", () => {
  it("stands and aims for a while, and then shoots one bullet that hits who stands still", () => {
    const all = lived(facing(6), 60)
    const shoots = all.findIndex(isShot)
    const aims = all
      .slice(0, shoots)
      .filter((y) => y.foes.glazed.does === "warns")
    expect(aims.length).toBeGreaterThanOrEqual(RAID.hunters.glazed.warns)
    expect(farBetween(aims[0].foes.glazed, aims.at(-1)!.foes.glazed)).toBe(0)
    expect(Object.keys(all[shoots].spits)).toHaveLength(1)
    const hurt = all.findIndex(isHurt)
    expect(hurt).toBeGreaterThan(shoots)
    // It is gone then, and leaves nothing on the ground.
    expect(isShot(all[hurt])).toBe(false)
    expect(all.at(-1)!.puddles).toEqual({})
  })

  it("misses who walks on in most of all shots, or rolls as it comes", () => {
    const near = (yard: Yard) =>
      Object.values(yard.spits).some(
        (spit) => farBetween(spit, yard.fighters.ann) < 40 * TILE,
      )
    const rolls = lived(facing(7), 60, (yard) =>
      doing({ aim: 0, way: NORTH, ...(near(yard) && { rolls: true }) }),
    )
    expect(rolls.some(isShot)).toBe(true)
    expect(rolls.some(isHurt)).toBe(false)
  })

  it("aims to where somebody will be, now and then", () => {
    const hurts = Array.from({ length: 24 }, (_, seed) =>
      lived({ ...facing(6), seed }, 45, () =>
        doing({ aim: 0, way: NORTH }),
      ).some(isHurt),
    ).filter(Boolean).length
    expect(hurts).toBeGreaterThan(3)
    expect(hurts).toBeLessThan(21)
  })

  it("doesn't shoot through a wall, but over what is low", () => {
    const behind = lived(facing(6), 60, undefined, wall(11))
    expect(behind.some(isHurt)).toBe(false)
    const over = lived(facing(6), 30, undefined, wall(11, true))
    expect(over.some(isHurt)).toBe(true)
  })

  it("keeps away from who comes near, and hurts nobody by a touch", () => {
    const { near } = RAID.hunters.glazed
    const all = lived(facing(1.5, { ready: 60 }), 50)
    const last = all.at(-1)!
    expect(farBetween(last.foes.glazed, last.fighters.ann)).toBeGreaterThan(
      0.8 * near,
    )
    expect(lived(facing(0.3, { ready: 9 }), 8).some(isHurt)).toBe(false)
  })

  it("goes to the side between two shots, and looks at one all the while", () => {
    const all = lived(facing(6), 90, () => doing({ aim: 0 }))
    const between = all.filter(({ foes }) => foes.glazed.does === "walks")
    expect(between.length).toBeGreaterThan(10)
    const ys = between.map(({ foes }) => foes.glazed.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(TILE)
    const { foes, fighters } = between.at(-1)!
    const off = turned(foes.glazed.way, wayTo(foes.glazed, fighters.ann))
    expect(Math.abs(off)).toBeLessThan(TURN / 16)
  })

  it("is told of when it shoots, and where its bullet meets a wall", () => {
    const watch = createYardWatch()
    const arena = wall(11)
    const yard = facing(6)
    const way = TURN / 2
    const bullet = { ...at(13, 20), way, since: 1, is: "bullet" as const }
    watch(yard, 0)
    const all = lived({ ...yard, spits: { bullet } }, 12, undefined, arena)
    const told = all.flatMap((each, i) => watch(each, i + 1))
    expect(told.map(({ kind }) => kind)).toContain("bang")
    const knock = told.find(({ kind }) => kind === "knock")
    expect(
      knock && "x" in knock && Math.abs(knock.x / TILE - 11.5),
    ).toBeLessThan(0.7)
    expect(told.map(({ kind }) => kind)).not.toContain("spit")
  })

  it("and its bullet are taken by another window", () => {
    const yard = lived(facing(6), 60).find(isShot)
    expect(isYard(JSON.parse(JSON.stringify(yard)))).toBe(true)
  })
})
