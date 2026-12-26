import { expect, it } from "vitest"
import { helpedAim } from "@/src/sim/yard/aimHelp"
import { wayTo } from "@/src/sim/yard/geometry"
import { EMPTY, quietYard, runner, TILE } from "./play"

const yard = quietYard()
const { ann } = yard.fighters
const at = (x: number, y: number) => runner(ann.x + x * TILE, ann.y + y * TILE)
const aimWith = (aim: number, ...foes: ReturnType<typeof at>[]) =>
  helpedAim(
    EMPTY,
    { ...yard, foes: Object.fromEntries(foes.map((foe, i) => [`${i}`, foe])) },
    ann,
    aim,
  )

it("pulls an aim gently to who is close to it, and leaves it alone otherwise", () => {
  const foe = at(6, 0.6)
  const right = wayTo(ann, foe)
  const helped = aimWith(0, foe)
  expect(helped).toBeGreaterThan(0)
  expect(helped).toBeLessThanOrEqual(right)
  expect(aimWith(0, at(6, 4))).toBe(0)
  expect(aimWith(0, at(-6, 0))).toBe(0)
  expect(aimWith(0)).toBe(0)
})

it("goes for who is closest to the aim of several, on either side of it", () => {
  const helped = aimWith(0, at(6, 0.9), at(9, -0.4))
  expect(helped).toBeGreaterThan(2048)
})
