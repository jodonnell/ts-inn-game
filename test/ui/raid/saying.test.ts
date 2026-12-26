import { expect, it } from "vitest"
import { SLOT } from "@/src/sim/raid/hearing"
import { mindAt } from "@/src/sim/raid/minds"
import type { Mood } from "@/src/sim/raid/state"
import type { Yard } from "@/src/sim/yard/state"
import { raidSayingIn } from "@/src/ui/raid/saying"
import { yardHudOf } from "@/src/ui/yard/hud"
import { EMPTY, quietYard, runner, TILE } from "../../sim/yard/play"

const EAR = EMPTY.starts[0]
const yardWith = (mood: Mood, tiles = 4): Yard => {
  const at = { x: EAR.x + tiles * TILE, y: EAR.y }
  const mind = { ...mindAt({ ...at, wanders: 0 }, 0), mood }
  return {
    ...{ ...quietYard(), arena: "raid", raid: { lies: {} } },
    foes: { foe: runner(at.x, at.y, { mind }) },
  }
}
const said = (yard: Yard) =>
  Array.from({ length: 60 }, (_, i) =>
    raidSayingIn(EMPTY, yard, i * SLOT, "ann"),
  ).flat()

it("has nobody talk who dozes, or is too far away to be heard", () => {
  expect(said(yardWith("wanders")).length).toBeGreaterThan(3)
  expect(said(yardWith("dozes"))).toEqual([])
  expect(said(yardWith("wanders", 18))).toEqual([])
})

it("has who listens ask who is there", () => {
  const kinds = said(yardWith("listens")).map(({ kind }) => kind)
  expect(new Set(kinds)).toEqual(new Set(["wonders"]))
})

it("tells what the keys do only at first", () => {
  const yard = yardWith("dozes")
  expect(yardHudOf(yard, 5, "ann")!.isNew).toBe(true)
  expect(yardHudOf(yard, 5000, "ann")!.isNew).toBe(false)
})
