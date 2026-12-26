import { describe, expect, it } from "vitest"
import { NO_KIT, withKit } from "./having"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import type { Mind } from "@/src/outside/combat/sim/raid/state"
import { stepRaid } from "@/src/outside/combat/sim/raid/step"
import type { Point } from "@/src/shared/sim/places"
import {
  farBetween,
  TURN,
  turned,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, FoeKind, Yard } from "@/src/outside/combat/sim/yard/state"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import {
  doing,
  EMPTY,
  quietYard,
  runner,
  TILE,
  withFighter,
} from "../yard/play"

const START = EMPTY.starts[0]
const [EAST, WEST] = [0, TURN / 2]
const east = (tiles: number): Point => ({
  x: START.x + tiles * TILE,
  y: START.y,
})
const foeAt = (kind: FoeKind, at: Point, more: Partial<Foe> = {}): Foe =>
  runner(at.x, at.y, {
    ...{ kind, left: YARD.foes[kind].left, way: WEST },
    ...more,
  })
const knowing = (at: Point): Mind => ({
  ...mindAt({ ...at, wanders: 0 }, 0),
  ...{ mood: "chases", saw: 0, at: START },
})
const yardWith = (foes: Yard["foes"]): Yard => ({
  ...{ ...quietYard(), arena: "street" },
  foes,
})
const played = (yard: Yard, steps: number, input: FightingInput = doing()) => {
  const all: Yard[] = []
  let now = yard
  for (let step = 0; step < steps; step += 1) {
    now = stepRaid(EMPTY, now, step, { ann: input })
    all.push(now)
  }
  return all
}
const shooting = doing({ aim: EAST, shoots: true })

describe("who hides behind their luggage", () => {
  const at = east(4)
  const hider = (way: number, more: Partial<Foe> = {}) =>
    foeAt("hider", at, { way, does: "rests", mind: knowing(at), ...more })
  const leftAfter = (foe: Foe) =>
    played(yardWith({ foe }), 9, shooting).at(-1)!.foes.foe?.left ?? 0

  it("isn't hurt by shots from before them, but by all others", () => {
    const { left } = YARD.foes.hider
    expect(leftAfter(hider(WEST))).toBe(left)
    expect(leftAfter(hider(EAST))).toBeLessThan(left)
    expect(leftAfter(hider(TURN / 4))).toBeLessThan(left)
  })

  it("turns to one in the end, but one who walks round them gets behind them", () => {
    const off = ({ way, x, y }: Foe, to: Point) =>
      Math.abs(turned(way, wayTo({ x, y }, to)))
    const before = hider(EAST, { does: "walks", ready: 10000 })
    const far = { ...before, ...east(7) }
    const still = played(yardWith({ foe: far }), 75).at(-1)!.foes.foe
    expect(off(still, START)).toBeLessThan(TURN / 16)

    const facing = hider(WEST, { does: "walks", ready: 10000 })
    let yard = yardWith({ foe: { ...facing, ...east(2) } })
    let most = 0
    for (let step = 0; step < 60; step += 1) {
      const { foe } = yard.foes
      const { ann } = yard.fighters
      const way = (wayTo(ann, foe) + TURN / 4) % TURN
      yard = stepRaid(EMPTY, yard, step, { ann: doing({ aim: way, way }) })
      most = Math.max(most, off(yard.foes.foe, yard.fighters.ann))
    }
    expect(most).toBeGreaterThan(YARD.foes.hider.covers)
  })

  it("is turned aside by a mop, and stands open then", () => {
    const near = east(1.4)
    const foe = foeAt("hider", near, { does: "rests", mind: knowing(near) })
    const kit = { ...NO_KIT, arms: [{ kind: "mop", loaded: 0 }] } as const
    const yard = yardWith({ foe })
    const { found } = withKit(yard.fighters.ann, kit)
    const armed = withFighter(yard, { found: { ...found!, isOut: true } })
    const [next] = played(armed, 1, shooting)
    expect(next.foes.foe.left).toBe(foe.left)
    const facing = wayTo(next.foes.foe, START)
    expect(Math.abs(turned(next.foes.foe.way, facing))).toBeGreaterThan(
      TURN / 6,
    )
  })
})

describe("who calls for the manager", () => {
  const at = east(6)
  const caller = foeAt("caller", at, { mind: knowing(at) })
  const dozing = (place: Point) =>
    foeAt("runner", place, {
      way: EAST,
      mind: mindAt({ ...place, wanders: 0 }, 0),
    })
  const near = { x: at.x, y: at.y + 9 * TILE }
  const yard = yardWith({ caller, near: dozing(near), far: dozing(east(-19)) })
  /** Until they have called, and somebody has come to that. */
  const all = played(yard, 60)
  const moodOf = (id: string) => all.at(-1)!.foes[id].mind!.mood

  it("has all who are near come to where they saw somebody", () => {
    expect(moodOf("near")).not.toBe("dozes")
    expect(moodOf("far")).toBe("dozes")
    const { foes } = played(yard, 200).at(-1)!
    expect(farBetween(foes.near, START)).toBeLessThan(farBetween(near, START))
  })

  it("draws a breath first, and says nothing if they are hit then", () => {
    const called = all.findIndex(({ foes }) => foes.caller.does === "runs")
    const warned = all.findIndex(({ foes }) => foes.caller.does === "warns")
    expect(warned).toBeGreaterThanOrEqual(0)
    expect(called - warned).toBeGreaterThan(10)
    const breathing = all[warned]
    const { caller: one } = breathing.foes
    const next = (hit?: number) => {
      const foes = {
        ...breathing.foes,
        caller: { ...one, ...(hit !== undefined && { hit }) },
      }
      return stepRaid(EMPTY, { ...breathing, foes }, warned + 1, {}).foes.caller
    }
    expect(next().does).toBe("warns")
    expect(next(warned + 2).does).toBe("rests")
  })

  it("does so only once they see somebody, and not again at once", () => {
    const calls = played(yard, 200).filter(
      ({ foes }, i, them) =>
        foes.caller.does === "runs" && them[i - 1]?.foes.caller.does !== "runs",
    )
    expect(calls.length).toBeLessThan(3)
    const blind = foeAt("caller", at, {
      way: EAST,
      mind: mindAt({ ...at, wanders: 0 }, 0),
    })
    for (const { foes } of played(yardWith({ blind }), 100))
      expect(foes.blind.does).toBe("walks")
  })
})
