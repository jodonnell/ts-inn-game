import { expect, it } from "vitest"
import { createMason } from "@/src/outside/town/render/mason"
import { bendTubes, canBend } from "@/src/outside/town/render/neonTubes"

const shapeOf = (text: string) => {
  const m = createMason()
  bendTubes({ m }, text, [0, 3, 0], [7, 1.4], 0xff6fa8)
  const shape = m.finish()!
  shape.computeBoundingBox()
  return shape
}

it("has all letters that are bent of glass at the diner, in both languages", () => {
  for (const text of ["Dot's Diner", "Diner Dot", "Eat", "Comer"])
    expect(canBend(text), text).toBe(true)
  expect(canBend("Quiz")).toBe(false)
})

it("fits its letters into the place that they are given", () => {
  for (const text of ["Dot's Diner", "Eat"]) {
    const { min, max } = shapeOf(text).boundingBox!
    expect(min.x).toBeGreaterThan(-3.6)
    expect(max.x).toBeLessThan(3.6)
    expect(min.y).toBeGreaterThan(2.2)
    expect(max.y).toBeLessThan(3.8)
    expect((min.x + max.x) / 2).toBeCloseTo(0, 0)
  }
})

it("has something dark behind its tubes, for the glow not to swallow them", () => {
  const { tint, position } = shapeOf("Eat").attributes
  const all = Array.from({ length: tint.count }, (_, i) => i)
  const glows = all.filter((i) => tint.getW(i) > 0)
  const dark = all.filter((i) => tint.getW(i) === 0)
  const mean = (some: number[]) =>
    some.reduce((sum, i) => sum + position.getZ(i), 0) / some.length
  expect(glows.length).toBeGreaterThan(100)
  expect(mean(dark)).toBeLessThan(mean(glows))
})
