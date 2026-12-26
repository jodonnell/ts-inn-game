import { describe, expect, it } from "vitest"
import { isEmpty, kitOf, NO_KIT } from "@/src/sim/raid/kit"
import { firstOuting } from "@/src/sim/raid/outing"
import { RAID } from "@/src/sim/raid/numbers"
import { stepRaid } from "@/src/sim/raid/step"
import { arenaOf } from "@/src/sim/yard/arena"
import { farBetween, slide } from "@/src/sim/yard/geometry"
import { createYardWatch } from "@/src/sim/yard/happenings"
import { YARD } from "@/src/sim/yard/numbers"
import type { Yard } from "@/src/sim/yard/state"
import { doing, withFighter } from "../yard/play"

const arena = arenaOf("raid")
const begin = (seed = 7, players = ["ann"]): Yard => ({
  ...firstOuting({ seed, players, step: 0 }),
  foes: {},
})
const lies = ({ raid }: Yard) => Object.values(raid!.lies)
const step = (yard: Yard, at = 0) => stepRaid(arena, yard, at, { ann: doing() })
const TROPHY = begin().raid!.lies.trophy

describe("what lies about out there", () => {
  it("has each weapon, rounds, bandages and what one is there for", () => {
    const yard = begin()
    const kits = lies(yard).map(({ kit }) => kit ?? NO_KIT)
    const kinds = kits.flatMap(({ arms }) => arms.map(({ kind }) => kind))
    expect(kinds.sort()).toEqual(["mop", "nailer", "shotgun"])
    for (const what of ["shells", "nails", "bandages"] as const)
      expect(kits.some((kit) => kit[what] > 0)).toBe(true)
    expect(TROPHY).toBeDefined()
  })

  it("lies where one can stand, and each at a place of its own", () => {
    for (const seed of [1, 2, 3, 4]) {
      const places = lies(begin(seed))
      for (const place of places) {
        const { x, y } = place
        const still = slide(
          arena,
          { x, y },
          { x: 0, y: 0 },
          YARD.fighter.radius,
        )
        expect(still).toEqual({ x, y })
        const nudged = [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ].map(([dx, dy]) =>
          slide(arena, { x, y }, { x: dx, y: dy }, YARD.fighter.radius),
        )
        expect(nudged.some((to) => to.x !== x || to.y !== y)).toBe(true)
      }
      const [first, ...others] = places
      for (const other of others)
        expect(farBetween(first, other)).toBeGreaterThan(RAID.lies.reach)
    }
  })

  it("is somewhere else for another try", () => {
    expect(begin(1).raid!.lies).not.toEqual(begin(2).raid!.lies)
  })

  it("is taken by who walks over it", () => {
    const yard = begin()
    const [id, lie] = Object.entries(yard.raid!.lies).find(
      ([, { kit }]) => kit !== undefined,
    )!
    const { x, y } = lie
    const next = step(withFighter(yard, { x, y }))
    expect(next.raid!.lies[id]).toBeUndefined()
    expect(isEmpty(kitOf(next.fighters.ann))).toBe(false)
    expect(isEmpty(kitOf(step(yard).fighters.ann))).toBe(true)
  })
})

describe("what one is out there for", () => {
  const { x, y } = TROPHY
  const taken = step(withFighter(begin(), { x, y }))

  it("is carried by who has found it", () => {
    expect(taken.raid!.carries).toBe("ann")
    expect(taken.raid!.lies.trophy).toBeUndefined()
    expect(taken.phase.kind).toBe("fight")
  })

  it("is won once it is brought home", () => {
    const home = arena.starts[0]
    expect(step(withFighter(taken, home), 1).phase.kind).toBe("won")
    expect(step(withFighter(begin(), home), 1).phase.kind).toBe("fight")
  })

  it("lies there again for another try", () => {
    const won = step(withFighter(taken, arena.starts[0]), 1)
    const starts = { ann: doing({ starts: true }) }
    const again = stepRaid(arena, won, 1000, starts)
    expect(again.phase.kind).toBe("fight")
    expect(again.raid!.lies.trophy).toBeDefined()
    expect(again.raid!.carries).toBeUndefined()
    expect(Object.keys(again.foes).length).toBeGreaterThan(5)
  })
})

it("is told of when somebody takes it", () => {
  const { x, y } = TROPHY
  const before = withFighter(begin(), { x, y })
  const watch = createYardWatch()
  watch(before, 0)
  expect(watch(step(before), 1)).toMatchObject([
    { kind: "takes", id: "trophy" },
  ])
})
