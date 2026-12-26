import { expect, it } from "vitest"
import { createDrawnTime } from "@/src/outside/combat/render/yard/drawnTime"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"

const FRAME = 1000 / 60
const STEP = 1000 / STEPS_PER_SECOND
/** The moments drawn at so many pictures, with a game that runs evenly. */
const run = (
  pictures: number,
  {
    off = () => 0,
    held = () => false,
  }: { off?: (i: number) => number; held?: (i: number) => boolean } = {},
) => {
  const time = createDrawnTime()
  const all: number[] = []
  for (let i = 0; i < pictures; i += 1) {
    const at = i * FRAME
    const now = at / STEP + off(i)
    const step = Math.floor(now)
    all.push(time({ step, alpha: now - step, at, isHeld: held(i) }))
  }
  return all
}
const gaps = (all: number[]) => all.slice(1).map((each, i) => each - all[i])

it("is right where the game is as long as that runs evenly", () => {
  const all = run(100)
  expect(all[99]).toBeCloseTo((99 * FRAME) / STEP, 5)
})

it("never goes back, nor by leaps, if the game puts itself right by a step", () => {
  const all = run(120, { off: (i) => (i % 40 < 20 ? 0 : -1) })
  expect(Math.min(...gaps(all))).toBeGreaterThan(0)
  expect(Math.max(...gaps(all))).toBeLessThan((2 * FRAME) / STEP)
})

it("stands still while it is held, and catches up soon after", () => {
  const all = run(60, { held: (i) => i >= 10 && i < 13 })
  expect(all[12]).toBe(all[9])
  expect(all[40]).toBeCloseTo((40 * FRAME) / STEP, 1)
})

it("goes at once to where the game is after a long pause", () => {
  const all = run(20, { off: (i) => (i < 10 ? 0 : 50) })
  expect(all[10]).toBeCloseTo((10 * FRAME) / STEP + 50, 5)
})
