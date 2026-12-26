import { expect, it } from "vitest"
import { helpedAim } from "@/src/outside/combat/sim/yard/aimHelp"
import { wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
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

it("gives nobody away who is out of sight, where one doesn't see everybody", () => {
  const far = RAID.sight.far / TILE
  const known = (x: number) => {
    const foe = at(x, 0.6)
    return { ...foe, mind: mindAt({ ...foe, wanders: 0 }, 0) }
  }
  expect(aimWith(0, known(far - 1))).toBeGreaterThan(0)
  expect(aimWith(0, known(far + 1))).toBe(0)
  expect(aimWith(0, at(far + 1, 0.6))).toBeGreaterThan(0)
})

it("helps over what is low, which shots fly over too", () => {
  const foe = at(6, 0.6)
  const low = { x: ann.x + 3 * TILE, y: ann.y - TILE }
  const arena = {
    ...{ ...EMPTY, stops: [] },
    things: [{ ...low, width: TILE, height: 3 * TILE }],
  }
  const aim = (of: typeof EMPTY) =>
    helpedAim(of, { ...yard, foes: { foe } }, ann, 0)
  expect(aim(arena)).toBeGreaterThan(0)
  expect(aim({ ...arena, stops: arena.things })).toBe(0)
})
