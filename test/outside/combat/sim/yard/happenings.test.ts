import { expect, it } from "vitest"
import { createYardWatch } from "@/src/outside/combat/sim/yard/happenings"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import {
  doing,
  NOTHING,
  played,
  quietYard,
  runner,
  spitter,
  TILE,
  withFighter,
} from "./play"

const start = quietYard()
const { ann } = start.fighters
/** All that is told of these yards, one after another. */
const toldOf = (yards: readonly Yard[], watch = createYardWatch()) =>
  yards.flatMap((yard, i) => watch(yard, i))
const kindsOf = (told: ReturnType<typeof toldOf>) =>
  told.map(({ kind }) => kind)

it("tells of each shot, hit and burst once, and where they were", () => {
  const foe = runner(ann.x + 4 * TILE, ann.y, { ready: 1e6 })
  const yard = { ...start, foes: { foe } }
  const all = [
    yard,
    ...played(yard, 40, (now) =>
      now.foes.foe ? { ann: doing({ shoots: true }) } : NOTHING,
    ),
  ]
  const told = toldOf(all)
  const { fired } = all.at(-1)!.fighters.ann
  const many = (kind: string) =>
    kindsOf(told).filter((each) => each === kind).length
  expect(many("shot")).toBe(fired)
  expect(many("hit")).toBe(foe.left - 1)
  expect(many("burst")).toBe(1)
  const burst = told.find(({ kind }) => kind === "burst")!
  expect(burst).toMatchObject({ id: "foe", what: "runner" })
  // Away from who has shot
  expect("way" in burst && Math.min(burst.way, 4096 - burst.way)).toBeLessThan(
    100,
  )
})

it("tells of nobody bursting who is only gone, as those who hunt are if they are far", () => {
  const foe = runner(ann.x + 4 * TILE, ann.y, { kind: "clay", ready: 1e6 })
  const yard = { ...start, foes: { foe } }
  const gone = { ...start, foes: {} }
  expect(kindsOf(toldOf([yard, gone]))).not.toContain("burst")
  const shot = { ...gone, burst: yard.burst + 1 }
  expect(kindsOf(toldOf([yard, shot]))).toContain("burst")
})

it("tells nothing twice where a step is worked out again a little differently", () => {
  const rolls = { ann: doing({ rolls: true, way: 0 }) }
  const once = played(start, 5, (_, step) => (step === 0 ? rolls : NOTHING))
  const later = played(start, 5, (_, step) => (step === 1 ? rolls : NOTHING))
  const watch = createYardWatch()
  watch(start, 0)
  const told = [
    ...watch(once[2], 3),
    ...watch(start, 0),
    ...watch(later[3], 4),
    ...watch(once[4], 5),
  ]
  // The quiet yard has no wave to go on with.
  expect(kindsOf(told).filter((kind) => kind !== "breath")).toEqual(["roll"])
})

it("tells of spits and splashes, warnings, hurts and falls", () => {
  const yard = withFighter(
    { ...start, foes: { foe: spitter(ann.x + 5 * TILE, ann.y) } },
    { hearts: 1 },
  )
  const kinds = kindsOf(toldOf([yard, ...played(yard, 60)]))
  for (const kind of ["warns", "spit", "splash", "hurt", "down", "lost"])
    expect(kinds.filter((each) => each === kind)).toHaveLength(1)
})

it("tells of a reload as it begins and ends, and of each wave", () => {
  const yard = withFighter(start, { rounds: 2 })
  const reloads = { ann: doing({ reloads: true }) }
  const all = [yard, ...played(yard, YARD.pistol.reload + 2, reloads)]
  const kinds = kindsOf(toldOf(all))
  expect(kinds.filter((kind) => kind === "reload")).toHaveLength(1)
  expect(kinds.filter((kind) => kind === "loaded")).toHaveLength(1)
  expect(kinds.filter((kind) => kind === "breath")).toHaveLength(1)
})

it("says nothing of what was there before it was watched", () => {
  const foe = runner(ann.x + 4 * TILE, ann.y, { ready: 1e6 })
  const all = played({ ...start, foes: { foe } }, 12, {
    ann: doing({ shoots: true }),
  })
  expect(toldOf([all.at(-1)!])).toEqual([])
})
