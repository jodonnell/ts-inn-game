import { expect, it } from "vitest"
import { createFades } from "@/src/outside/combat/render/raid/fades"

it("shows who comes into sight soon, and lets who leaves it fade", () => {
  const fades = createFades()
  expect(fades.show("ann", false, 0.016)).toBe(0)
  let shown = 0
  for (let i = 0; i < 10; i += 1) shown = fades.show("ann", true, 0.016)
  expect(shown).toBe(1)
  shown = fades.show("ann", false, 0.1)
  expect(shown).toBeGreaterThan(0.3)
  expect(shown).toBeLessThan(1)
  for (let i = 0; i < 10; i += 1) shown = fades.show("ann", false, 0.03)
  expect(shown).toBe(0)
})

it("forgets who is no more", () => {
  const fades = createFades()
  for (let i = 0; i < 10; i += 1) fades.show("ann", true, 0.1)
  fades.keep({ bob: 1 })
  expect(fades.show("ann", false, 0.01)).toBe(0)
})
